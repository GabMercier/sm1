/**
 * Appointment Service
 * Handles fetching appointments from Dynamics via Power Automate Flow
 */

import { logger } from '@/lib/logger';

/**
 * Helper function to get anti-forgery token from Power Pages shell
 */
async function getToken(): Promise<string> {
  const shell = (window as any).shell;
  if (!shell || typeof shell.getTokenDeferred !== 'function') {
    throw new Error('Power Pages shell.getTokenDeferred is not available');
  }

  const token = await shell.getTokenDeferred();

  if (!token || typeof token !== 'string') {
    throw new Error('Invalid token received from shell.getTokenDeferred');
  }

  return token;
}

export interface DynamicsAppointment {
  activityid: string;
  subject: string;
  scheduledstart: string;
  scheduledend: string;
  scheduleddurationminutes: number;
  statecode: number; // 0 = Open, 1 = Completed, 2 = Canceled
  statecodename: string;
  statuscode: number;
  statuscodename: string;
  isonlinemeeting: boolean;
  onlinemeetingjoinurl?: string;
  location?: string;
  _ownerid_value: string;
  _ownerid_value_formatted?: string; // Advisor name
  _regardingobjectid_value: string; // Contact ID
  _regardingobjectid_value_formatted?: string; // Contact name
}

export interface AppointmentsResponse {
  success: boolean;
  appointments: DynamicsAppointment[];
  error?: string;
}

/**
 * Fetch appointments for a single contact ID
 * @param contactId - Single contact ID to fetch appointments for
 * @returns Promise with appointments data
 */
async function fetchAppointmentsForContact(contactId: string): Promise<DynamicsAppointment[]> {
  const flowUrl = `/_api/cloudflow/v1.0/trigger/9f4411b7-19f7-f011-8406-000d3ae9a71c`;

  // Get anti-forgery token
  const token = await getToken();

  // Call Flow with contact ID
  const formData = new URLSearchParams();
  formData.append('__RequestVerificationToken', token);
  formData.append('eventData', JSON.stringify({
    ContactID: contactId,
  }));

  const response = await fetch(flowUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString(),
  });

  if (!response.ok) {
    logger.error(`Failed to fetch appointments for contact ${contactId}:`, response.statusText);
    throw new Error(`Failed to fetch appointments: ${response.statusText}`);
  }

  const data = await response.json();
  logger.debug(`Appointments fetched for contact ${contactId}:`, data);

  // Parse the response - Flow returns data in 'rdv' property as a JSON string
  let appointments: DynamicsAppointment[] = [];

  // First, parse the rdv string to get the array
  let appointmentArray: any[] = [];
  if (data.rdv && typeof data.rdv === 'string') {
    try {
      appointmentArray = JSON.parse(data.rdv);
    } catch (error) {
      logger.error('Failed to parse rdv JSON:', error);
    }
  } else if (data.rdv && Array.isArray(data.rdv)) {
    appointmentArray = data.rdv;
  }

  if (appointmentArray && Array.isArray(appointmentArray)) {
    appointments = appointmentArray.map((apt: any) => ({
      activityid: apt.activityid,
      subject: apt.subject,
      scheduledstart: apt.scheduledstart,
      scheduledend: apt.scheduledend,
      scheduleddurationminutes: apt.scheduleddurationminutes,
      statecode: apt.statecode,
      statecodename: apt['statecode@OData.Community.Display.V1.FormattedValue'] || apt.statecodename,
      statuscode: apt.statuscode,
      statuscodename: apt['statuscode@OData.Community.Display.V1.FormattedValue'] || apt.statuscodename,
      isonlinemeeting: apt.isonlinemeeting,
      onlinemeetingjoinurl: apt.onlinemeetingjoinurl,
      location: apt.location,
      _ownerid_value: apt._ownerid_value,
      _ownerid_value_formatted: apt['_ownerid_value@OData.Community.Display.V1.FormattedValue'],
      _regardingobjectid_value: apt._regardingobjectid_value,
      _regardingobjectid_value_formatted: apt['_regardingobjectid_value@OData.Community.Display.V1.FormattedValue'],
    }));
  }

  return appointments;
}

/**
 * Fetch appointments for given contact IDs
 * @param contactIds - Array of contact IDs to fetch appointments for
 * @returns Promise with appointments data
 */
export async function fetchAppointments(contactIds: string[]): Promise<AppointmentsResponse> {
  try {
    logger.debug(`Fetching appointments for ${contactIds.length} contact(s):`, contactIds);

    // Call the Flow once per contact ID and collect all results
    const allAppointments: DynamicsAppointment[] = [];
    const errors: string[] = [];

    for (const contactId of contactIds) {
      try {
        const contactAppointments = await fetchAppointmentsForContact(contactId);
        allAppointments.push(...contactAppointments);
        logger.debug(`Found ${contactAppointments.length} appointment(s) for contact ${contactId}`);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        logger.error(`Error fetching appointments for contact ${contactId}:`, errorMsg);
        errors.push(`Contact ${contactId}: ${errorMsg}`);
        // Continue with other contacts even if one fails
      }
    }

    logger.debug(`Total appointments fetched: ${allAppointments.length}`);

    // If we got some appointments, consider it a success even if some contacts failed
    if (allAppointments.length > 0 || errors.length === 0) {
      return {
        success: true,
        appointments: allAppointments,
      };
    } else {
      // All contacts failed
      return {
        success: false,
        appointments: [],
        error: errors.join('; '),
      };
    }
  } catch (error) {
    logger.error('Error fetching appointments:', error);
    return {
      success: false,
      appointments: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Determine appointment type based on Dynamics data
 */
export function getAppointmentType(appointment: DynamicsAppointment): 'video' | 'phone' | 'in-person' {
  if (appointment.isonlinemeeting && appointment.onlinemeetingjoinurl) {
    return 'video';
  }
  if (appointment.location) {
    return 'in-person';
  }
  // Default to phone if neither video nor in-person
  return 'phone';
}

/**
 * Determine appointment status based on state and scheduled time
 */
export function getAppointmentStatus(appointment: DynamicsAppointment): 'upcoming' | 'past' | 'cancelled' {
  // statecode: 0 = Open, 1 = Completed, 2 = Canceled
  if (appointment.statecode === 2) {
    return 'cancelled';
  }

  const scheduledStart = new Date(appointment.scheduledstart);
  const now = new Date();

  if (scheduledStart > now) {
    return 'upcoming';
  }

  return 'past';
}
