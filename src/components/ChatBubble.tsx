import { useEffect, useCallback } from "react";
import type { NormalizedContactData } from "@/types/contact";
import type { DynamicsAppointment } from "@/services/appointmentService";
import { getOmnichannelConfig } from "@/config/omnichannelConfig";
import { logger } from "@/lib/logger";

interface ChatBubbleProps {
  onNavigateToMessaging?: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  isMinimized: boolean;
  setIsMinimized: (minimized: boolean) => void;
  contactData?: NormalizedContactData;
  appointments?: DynamicsAppointment[];
}

/**
 * ChatBubble Component
 *
 * This component handles ONLY the Omnichannel Live Chat Widget.
 * The Omnichannel widget creates its own bubble UI automatically.
 * We just load the script and provide context.
 */
export const ChatBubble = ({
  contactData,
  appointments
}: ChatBubbleProps) => {

  logger.debug('ChatBubble rendered', {
    hasContactData: !!contactData,
    contactId: contactData?.contactId,
    familyMembersCount: contactData?.familyMembers?.length || 0,
    appointmentsCount: appointments?.length || 0
  });

  /**
   * Build ultra-compact context for Omnichannel chat
   *
   * IMPORTANT: Minimal payload to avoid 500 errors from Omnichannel size limits.
   * The Copilot agent can hydrate full details from Dataverse using contactId.
   */
  const buildMinimalContext = useCallback(() => {
    if (!contactData) return null;

    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Get primary address - just city
    const primaryAddress = (contactData.addresses || []).find(addr => addr.addressnumber === 1)
      || (contactData.addresses || [])[0];

    // Active coverages - id, type & status, max 3
    const coverages = (contactData.coverages || [])
      .filter(cov => cov.statecodename?.toLowerCase() === 'active' || cov.statecode === 0)
      .slice(0, 3)
      .map(cov => ({ id: cov.vos_couvertureid, type: cov.vos_typedecouverturename, status: cov.statuscodename }));

    // Active incidents - just id & status, max 3
    const incidents = (contactData.incidents || [])
      .filter(inc => inc.statecodename?.toLowerCase() === 'active' || inc.statecode === 0)
      .slice(0, 3)
      .map(inc => ({ id: inc.incidentid, status: inc.statuscodename }));

    // Upcoming appointments - just id, date & type, max 3
    const appointments_list = (appointments || [])
      .filter(apt => {
        const aptDate = new Date(apt.scheduledstart);
        return aptDate >= now && aptDate <= thirtyDaysFromNow;
      })
      .slice(0, 3)
      .map(apt => ({
        id: apt.activityid,
        date: apt.scheduledstart,
        type: apt.isonlinemeeting ? 'video' : apt.location ? 'in-person' : 'phone',
      }));

    // Ultra-compact connected user context
    const connectedUserRecord = {
      id: contactData.contactId,
      firstname: contactData.firstname,
      lastname: contactData.lastname,
      city: primaryAddress?.city || null,
      coverages,
      incidents,
      appointments: appointments_list,
      counts: {
        coverages: (contactData.coverages || []).length,
        incidents: (contactData.incidents || []).length,
        documents: (contactData.documents || []).length,
        appointments: (appointments || []).length,
        family: (contactData.familyMembers || []).length,
      },
    };

    // Family members - include all relevant GUIDs plus minimal info
    const familyMembersArray = (contactData.familyMembers || []).map(member => {
      const memberCoverages = (contactData.coverages || [])
        .filter(cov => cov.vos_contact === member.vos_contact &&
          (cov.statecodename?.toLowerCase() === 'active' || cov.statecode === 0))
        .slice(0, 2)
        .map(cov => ({ id: cov.vos_couvertureid, type: cov.vos_typedecouverturename, status: cov.statuscodename }));

      const memberIncidentCount = (contactData.incidents || [])
        .filter(inc => inc.customerid === member.vos_contact &&
          (inc.statecodename?.toLowerCase() === 'active' || inc.statecode === 0)).length;

      const memberAppointmentCount = (appointments || [])
        .filter(apt => {
          const aptDate = new Date(apt.scheduledstart);
          return apt._regardingobjectid_value === member.vos_contact &&
            aptDate >= now && aptDate <= thirtyDaysFromNow;
        }).length;

      return {
        contactId: member.vos_contact,           // Contact GUID
        membreId: member.vos_membrefamilleid,    // Membre famille GUID
        familleId: member.vos_famille,           // Famille GUID
        firstname: member.firstname,
        lastname: member.lastname,
        role: member.vos_roledanslafamillename,
        coverages: memberCoverages,
        activeIncidents: memberIncidentCount,
        upcomingAppointments: memberAppointmentCount,
      };
    });

    return {
      connectedUserRecord,
      familyMembersArray,
    };
  }, [contactData, appointments]);

  // Function to start Omnichannel chat with context
  const startOmnichannelChat = useCallback(() => {
    try {
      if (typeof window !== 'undefined' &&
          (window as any).Microsoft?.Omnichannel?.LiveChatWidget?.SDK) {
        logger.info('Starting Omnichannel chat...');

        const context = buildMinimalContext();
        if (context) {
          const customContext = {
            'ConnectedUserRecordString': JSON.stringify(context.connectedUserRecord),
            'FamilyMembersArrayString': JSON.stringify(context.familyMembersArray),
          };

          const payloadSize = JSON.stringify(customContext).length;
          logger.debug(`Starting chat with context (${payloadSize} bytes)`, customContext);

          // Pass context directly to startChat
          (window as any).Microsoft.Omnichannel.LiveChatWidget.SDK.startChat(customContext);
        } else {
          // No contact data, start without context
          (window as any).Microsoft.Omnichannel.LiveChatWidget.SDK.startChat();
        }
      } else {
        logger.warn('Omnichannel SDK not available yet');
      }
    } catch (error) {
      logger.error('Failed to start Omnichannel chat:', error);
    }
  }, [buildMinimalContext]);

  // Load Omnichannel script dynamically - only when contactData is ready
  useEffect(() => {
    // Don't load script until contact data is available (context ready)
    if (!contactData) {
      logger.debug('Waiting for contact data before loading Omnichannel script');
      return;
    }

    // Check if script is already loaded
    if (document.getElementById('Microsoft_Omnichannel_LCWidget')) {
      logger.debug('Omnichannel script already loaded');
      return;
    }

    // Get environment-specific configuration
    const config = getOmnichannelConfig();
    if (!config) {
      logger.warn('Omnichannel is not configured for this environment — chat widget disabled');
      return;
    }
    logger.flow(`Loading Omnichannel widget for ${config.environment.toUpperCase()}`, config);

    // Define the customization callback function on window BEFORE loading the script
    // This controls only the chat button styling - letting SDK handle chat window size
    (window as any).lcw = () => {
      const buttonWidth = "230px";
      const iconSize = "60px";
      const textMaxWidth = "230px";

      logger.debug('lcw() customization callback invoked');

      return {
        // Chat button styling only
        chatButtonProps: {
          styleProps: {
            generalStyleProps: {
              width: buttonWidth,
              maxWidth: buttonWidth
            },
            iconStyleProps: {
              width: iconSize,
              height: iconSize,
              minWidth: iconSize,
              minHeight: iconSize,
              flexShrink: 0,
              borderRadius: "9999px",
              overflow: "hidden"
            },
            iconImageStyleProps: {
              width: "100%",
              height: "100%",
              objectFit: "cover"
            },
            textContainerStyleProps: {
              width: textMaxWidth,
              maxWidth: textMaxWidth,
              flex: "1 1 auto",
              minWidth: 0
            },
            titleStyleProps: {
              maxWidth: textMaxWidth,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap"
            },
            subtitleStyleProps: {
              maxWidth: textMaxWidth,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap"
            }
          }
        }
        // No liveChatWidgetProps or webChatContainerProps - let SDK use defaults
      };
    };

    // Create script element
    const script = document.createElement('script');
    script.id = 'Microsoft_Omnichannel_LCWidget';
    script.src = 'https://oc-cdn-public.azureedge.net/livechatwidget/scripts/LiveChatBootstrapper.js';
    script.setAttribute('v2', '');  // IMPORTANT: v2 attribute for proper customization support
    script.setAttribute('data-app-id', config.appId);
    script.setAttribute('data-lcw-version', 'prod');
    script.setAttribute('data-org-id', config.orgId);
    script.setAttribute('data-org-url', config.orgUrl);
    script.setAttribute('data-customization-callback', 'lcw');
    script.async = true;

    // Add error handler with fallback
    script.onerror = () => {
      logger.warn('Primary CDN failed, trying fallback CDN...');
      script.remove();

      const fallbackScript = document.createElement('script');
      fallbackScript.id = 'Microsoft_Omnichannel_LCWidget';
      fallbackScript.src = 'https://ocprodpubliccangs.blob.core.windows.net/livechatwidget/scripts/LiveChatBootstrapper.js';
      fallbackScript.setAttribute('v2', '');  // IMPORTANT: v2 attribute for proper customization support
      fallbackScript.setAttribute('data-app-id', config.appId);
      fallbackScript.setAttribute('data-lcw-version', 'prod');
      fallbackScript.setAttribute('data-org-id', config.orgId);
      fallbackScript.setAttribute('data-org-url', config.orgUrl);
      fallbackScript.setAttribute('data-customization-callback', 'lcw');
      fallbackScript.async = true;

      fallbackScript.onerror = () => {
        logger.error('Both CDNs failed to load Omnichannel script');
      };

      fallbackScript.onload = () => {
        logger.flow('Omnichannel script loaded from fallback CDN');
      };

      document.body.appendChild(fallbackScript);
    };

    script.onload = () => {
      logger.flow('Omnichannel script loaded from primary CDN');
    };

    document.body.appendChild(script);

    return () => {
      // Don't remove script on unmount - keep it loaded
      logger.debug('ChatBubble unmounting, keeping Omnichannel script loaded');
    };
  }, [contactData]); // Load script only when contactData is available


  // Set up context provider
  useEffect(() => {
    if (!contactData) {
      logger.debug('Waiting for contact data to set context provider');
      return;
    }

    logger.debug('Setting up Omnichannel context provider');

    const contextProvider = () => {

      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      // Get primary address - just city
      const primaryAddress = (contactData.addresses || []).find(addr => addr.addressnumber === 1)
        || (contactData.addresses || [])[0];

      // Active coverages - id, type & status, max 3
      const coverages = (contactData.coverages || [])
        .filter(cov => cov.statecodename?.toLowerCase() === 'active' || cov.statecode === 0)
        .slice(0, 3)
        .map(cov => ({ id: cov.vos_couvertureid, type: cov.vos_typedecouverturename, status: cov.statuscodename }));

      // Active incidents - just id & status, max 3
      const incidents = (contactData.incidents || [])
        .filter(inc => inc.statecodename?.toLowerCase() === 'active' || inc.statecode === 0)
        .slice(0, 3)
        .map(inc => ({ id: inc.incidentid, status: inc.statuscodename }));

      // Upcoming appointments - just id, date & type, max 3
      const appointments_list = (appointments || [])
        .filter(apt => {
          const aptDate = new Date(apt.scheduledstart);
          return aptDate >= now && aptDate <= thirtyDaysFromNow;
        })
        .slice(0, 3)
        .map(apt => ({
          id: apt.activityid,
          date: apt.scheduledstart,
          type: apt.isonlinemeeting ? 'video' : apt.location ? 'in-person' : 'phone',
        }));

      // Ultra-compact connected user context
      const connectedUserRecord = {
        id: contactData.contactId,
        firstname: contactData.firstname,
        lastname: contactData.lastname,
        city: primaryAddress?.city || null,
        coverages,
        incidents,
        appointments: appointments_list,
        counts: {
          coverages: (contactData.coverages || []).length,
          incidents: (contactData.incidents || []).length,
          documents: (contactData.documents || []).length,
          appointments: (appointments || []).length,
          family: (contactData.familyMembers || []).length,
        },
      };

      // Family members - include all relevant GUIDs plus minimal info
      const familyMembersArray = (contactData.familyMembers || []).map(member => {
        const memberCoverages = (contactData.coverages || [])
          .filter(cov => cov.vos_contact === member.vos_contact &&
            (cov.statecodename?.toLowerCase() === 'active' || cov.statecode === 0))
          .slice(0, 2)
          .map(cov => ({ id: cov.vos_couvertureid, type: cov.vos_typedecouverturename, status: cov.statuscodename }));

        const memberIncidentCount = (contactData.incidents || [])
          .filter(inc => inc.customerid === member.vos_contact &&
            (inc.statecodename?.toLowerCase() === 'active' || inc.statecode === 0)).length;

        const memberAppointmentCount = (appointments || [])
          .filter(apt => {
            const aptDate = new Date(apt.scheduledstart);
            return apt._regardingobjectid_value === member.vos_contact &&
              aptDate >= now && aptDate <= thirtyDaysFromNow;
          }).length;

        return {
          contactId: member.vos_contact,           // Contact GUID
          membreId: member.vos_membrefamilleid,    // Membre famille GUID
          familleId: member.vos_famille,           // Famille GUID
          firstname: member.firstname,
          lastname: member.lastname,
          role: member.vos_roledanslafamillename,
          coverages: memberCoverages,
          activeIncidents: memberIncidentCount,
          upcomingAppointments: memberAppointmentCount,
        };
      });

      // Stringify the data
      const connectedUserRecordString = JSON.stringify(connectedUserRecord);
      const familyMembersArrayString = JSON.stringify(familyMembersArray);

      // Log payload size in dev mode
      const totalSize = connectedUserRecordString.length + familyMembersArrayString.length;
      logger.debug(`Omnichannel context payload: ${totalSize} bytes`, { connectedUserRecord, familyMembersArray });

      // Return context object matching Omnichannel variable names
      return {
        'ConnectedUserRecordString': connectedUserRecordString,
        'FamilyMembersArrayString': familyMembersArrayString,
      };
    };

    // Listen for lcw:ready event to set context provider
    const handleLivechatReadyEvent = () => {
      try {
        if (typeof window !== 'undefined' &&
            (window as any).Microsoft?.Omnichannel?.LiveChatWidget?.SDK) {
          (window as any).Microsoft.Omnichannel.LiveChatWidget.SDK.setContextProvider(contextProvider);
          logger.flow('Omnichannel context provider set successfully');
        } else {
          logger.warn('Omnichannel SDK not available');
        }
      } catch (error) {
        logger.error('Failed to set Omnichannel context provider:', error);
      }
    };

    // Check if widget is already ready (event might have fired before listener was added)
    const checkIfAlreadyReady = () => {
      if (typeof window !== 'undefined' &&
          (window as any).Microsoft?.Omnichannel?.LiveChatWidget?.SDK) {
        try {
          (window as any).Microsoft.Omnichannel.LiveChatWidget.SDK.setContextProvider(contextProvider);
          logger.flow('Omnichannel context provider set (immediate)');
        } catch (error) {
          logger.error('Failed to set context provider:', error);
        }
      }
    };

    // Try to set immediately if already ready
    checkIfAlreadyReady();

    // Listen for lcw:error event
    const handleLivechatErrorEvent = (errorEvent: any) => {
      logger.error('Omnichannel Live Chat error:', errorEvent);

      // Check if error is about inactive cached conversation
      if (errorEvent?.detail?.errorDescription?.includes('inactive')) {
        logger.info('Clearing inactive chat cache...');

        try {
          // Clear Omnichannel cache by ending the chat
          if ((window as any).Microsoft?.Omnichannel?.LiveChatWidget?.SDK) {
            (window as any).Microsoft.Omnichannel.LiveChatWidget.SDK.endChat();
          }

          // Clear localStorage items related to Omnichannel
          const omnichannelKeys = Object.keys(localStorage).filter(key =>
            key.includes('oc-') || key.includes('livechat') || key.includes('Microsoft_Omnichannel')
          );
          omnichannelKeys.forEach(key => localStorage.removeItem(key));

          logger.info('Chat cache cleared');
        } catch (err) {
          logger.error('Failed to clear chat cache:', err);
        }
      }
    };

    // Add event listeners
    window.addEventListener('lcw:ready', handleLivechatReadyEvent);
    window.addEventListener('lcw:error', handleLivechatErrorEvent);

    // Clean up on unmount
    return () => {
      window.removeEventListener('lcw:ready', handleLivechatReadyEvent);
      window.removeEventListener('lcw:error', handleLivechatErrorEvent);
    };
  }, [contactData, appointments]);

  // This component doesn't render anything - Omnichannel creates its own UI
  return null;
};
