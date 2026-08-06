import { useEffect, useRef, useState } from "react";
import { Bot, X, Minimize2, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { logger } from "@/lib/logger";

/**
 * IMPORTANT: In Copilot Studio, you must create global variables:
 * - ConnectedUserRecord (object)
 * - FamilyMembersArray (array)
 *
 * Both must have "External sources can set values" enabled in the variable settings
 * so that the context passed from this component is captured by the agent.
 */

interface CopilotChatProps {
  // User contact data to pass to Copilot
  connectedUserRecord?: Record<string, any>;
  // Array of family members to pass to Copilot
  familyMembersArray?: any[];
  // Control visibility
  open: boolean;
  onClose: () => void;
  // DirectLine secret from Copilot Studio
  directLineSecret: string;
  // Optional: Language for UI
  language?: 'fr' | 'en';
}

// WebChat types (minimal, since we're loading from CDN)
declare global {
  interface Window {
    WebChat?: {
      createDirectLine: (options: { token?: string; secret?: string; domain?: string }) => any;
      renderWebChat: (options: any, element: HTMLElement) => void;
      createStore: (initialState?: any, middleware?: any) => any;
      createStoreWithDevTools?: (initialState?: any, middleware?: any) => any;
    };
  }
}

export const CopilotChat = ({
  connectedUserRecord,
  familyMembersArray,
  open,
  onClose,
  directLineSecret,
  language = 'fr',
}: CopilotChatProps) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [chatReady, setChatReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const directLineRef = useRef<any>(null);
  const storeRef = useRef<any>(null);
  const contextSentRef = useRef(false);

  const content = {
    fr: {
      title: "Agent IA RAMQ",
      loading: "Chargement de l'agent...",
      error: "Erreur de connexion",
      retry: "Réessayer",
    },
    en: {
      title: "RAMQ AI Agent",
      loading: "Loading agent...",
      error: "Connection error",
      retry: "Retry",
    },
  };

  const t = content[language];

  // Step 1: Load WebChat script from CDN
  useEffect(() => {
    // Check if script already loaded
    if (window.WebChat) {
      logger.debug('WebChat SDK already loaded');
      setScriptLoaded(true);
      return;
    }

    // Check if script tag already exists
    if (document.querySelector('script[src*="botframework-webchat"]')) {
      logger.debug('WebChat script tag found, waiting for load...');
      // Wait for it to load
      const checkInterval = setInterval(() => {
        if (window.WebChat) {
          logger.debug('WebChat SDK loaded');
          setScriptLoaded(true);
          clearInterval(checkInterval);
        }
      }, 100);
      return () => clearInterval(checkInterval);
    }

    logger.debug('Loading WebChat SDK from CDN...');
    const script = document.createElement('script');
    script.src = 'https://cdn.botframework.com/botframework-webchat/latest/webchat.js';
    script.async = true;
    script.onload = () => {
      logger.debug('WebChat SDK loaded successfully');
      setScriptLoaded(true);
    };
    script.onerror = () => {
      logger.error('Failed to load WebChat SDK');
      setError('Failed to load chat SDK');
    };
    document.body.appendChild(script);

    return () => {
      // Don't remove script - keep it loaded for the session
      logger.debug('CopilotChat unmounting, keeping WebChat script loaded');
    };
  }, []);

  // Step 2: Initialize DirectLine connection and render WebChat
  useEffect(() => {
    if (!scriptLoaded || !window.WebChat || !open || chatReady) {
      return;
    }

    const initializeChat = async () => {
      try {
        logger.debug('Initializing Copilot chat connection...');

        // Create DirectLine connection using the secret as token
        // DirectLine will automatically exchange the secret for a token
        const directLine = (window.WebChat!.createDirectLine as any)({
          secret: directLineSecret,
        });
        directLineRef.current = directLine;
        logger.debug('DirectLine connection created');

        // Create store with middleware to send context on connection
        const store = window.WebChat!.createStore({}, ({ dispatch }: any) => (next: any) => (action: any) => {
          // When DirectLine connection is established, send context
          if (action.type === 'DIRECT_LINE/CONNECT_FULFILLED') {
            logger.debug('DirectLine connected, preparing to send context...');

            // Send context as event activity after a short delay to ensure connection is ready
            setTimeout(() => {
              if (!contextSentRef.current && directLineRef.current) {
                logger.debug('Sending context to Copilot:', {
                  ConnectedUserRecord: connectedUserRecord,
                  FamilyMembersArray: familyMembersArray,
                });

                // Send context as event activity
                directLineRef.current
                  .postActivity({
                    type: 'event',
                    name: 'setContext',
                    value: {
                      ConnectedUserRecord: connectedUserRecord || {},
                      FamilyMembersArray: familyMembersArray || [],
                    },
                    from: { id: 'user', role: 'user' },
                  })
                  .subscribe(
                    () => {
                      logger.debug('Context sent successfully');
                      contextSentRef.current = true;
                    },
                    (error: any) => {
                      logger.error('Failed to send context:', error);
                    }
                  );
              }
            }, 1000);
          }

          return next(action);
        });
        storeRef.current = store;

        // Render WebChat
        if (chatContainerRef.current) {
          window.WebChat!.renderWebChat(
            {
              directLine,
              store,
              styleOptions: {
                botAvatarInitials: 'IA',
                userAvatarInitials: 'ME',
                hideUploadButton: true,
                bubbleBackground: 'hsl(205, 92%, 31%)',
                bubbleFromUserBackground: 'hsl(210, 40%, 96.1%)',
                bubbleFromUserTextColor: 'hsl(210, 11%, 15%)',
              },
              locale: language === 'fr' ? 'fr-FR' : 'en-US',
            },
            chatContainerRef.current
          );

          logger.debug('WebChat rendered successfully');
          setChatReady(true);
          setError(null);
          setRetryCount(0);
        }
      } catch (err) {
        logger.error('Failed to initialize chat:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');

        // Auto-retry up to 3 times
        if (retryCount < 3) {
          logger.debug(`Retrying connection (${retryCount + 1}/3)...`);
          setTimeout(() => {
            setRetryCount(prev => prev + 1);
            setChatReady(false);
          }, 2000);
        }
      }
    };

    initializeChat();
  }, [scriptLoaded, open, chatReady, directLineSecret, connectedUserRecord, familyMembersArray, language, retryCount]);

  // Reset context sent flag when user data changes
  useEffect(() => {
    contextSentRef.current = false;
  }, [connectedUserRecord, familyMembersArray]);

  // Manual retry handler
  const handleRetry = () => {
    setError(null);
    setChatReady(false);
    setRetryCount(0);
    contextSentRef.current = false;
  };

  if (!open) {
    return null;
  }

  return (
    <Card
      className={`fixed bottom-20 right-4 w-[400px] shadow-2xl z-50 flex flex-col border-2 transition-all duration-300 ${
        isMinimized ? 'h-14' : 'h-[600px]'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b bg-primary text-primary-foreground flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5" />
          <span className="font-semibold">{t.title}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMinimized(!isMinimized)}
            className="h-8 w-8 p-0 hover:bg-primary-foreground/20 text-primary-foreground"
            aria-label={isMinimized ? "Maximize" : "Minimize"}
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0 hover:bg-primary-foreground/20 text-primary-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Chat Content Area */}
      <div className={`flex-1 overflow-hidden bg-background ${isMinimized ? 'hidden' : ''}`}>
        {error ? (
          <div className="flex flex-col items-center justify-center h-full p-4 text-center">
            <Bot className="w-12 h-12 text-destructive mb-2" />
            <p className="text-sm text-destructive mb-4">{t.error}</p>
            <p className="text-xs text-muted-foreground mb-4">{error}</p>
            <Button onClick={handleRetry} variant="outline" size="sm">
              {t.retry}
            </Button>
          </div>
        ) : !chatReady ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Bot className="w-12 h-12 mb-2 animate-pulse text-primary" />
            <p className="text-sm text-muted-foreground">{t.loading}</p>
          </div>
        ) : null}

        {/* WebChat container */}
        <div
          ref={chatContainerRef}
          className="w-full h-full"
          style={{
            display: chatReady ? 'block' : 'none',
          }}
        />
      </div>
    </Card>
  );
};
