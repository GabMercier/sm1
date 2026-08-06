/**
 * ProfileAppointmentsTab Component
 * Displays list of appointments with ability to book new ones via Microsoft Bookings
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLanguage } from '@/hooks/use-language';
import { Calendar, Plus, Clock, MapPin, Video, Phone, RefreshCw, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';
import {
  fetchAppointments,
  getAppointmentType,
  getAppointmentStatus,
  type DynamicsAppointment
} from '@/services/appointmentService';

interface ProfileAppointmentsTabProps {
  contactData?: any;
}

interface Appointment {
  id: string;
  title: string;
  date: string;
  time: string;
  endTime: string;
  type: 'in-person' | 'video' | 'phone';
  location?: string;
  joinUrl?: string;
  advisor: string;
  status: 'upcoming' | 'past' | 'cancelled';
  contactName?: string;
}

export const ProfileAppointmentsTab: React.FC<ProfileAppointmentsTabProps> = ({ contactData }) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const translations = {
    fr: {
      title: 'Mes rendez-vous',
      description: 'Consultez vos rendez-vous passés et à venir',
      newAppointment: 'Nouveau rendez-vous',
      bookingTitle: 'Prendre un rendez-vous',
      upcoming: 'À venir',
      past: 'Passé',
      cancelled: 'Annulé',
      noAppointments: 'Aucun rendez-vous',
      noAppointmentsDesc: 'Vous n\'avez pas encore de rendez-vous planifiés.',
      inPerson: 'En personne',
      video: 'Vidéo',
      phone: 'Téléphone',
      advisor: 'Conseiller',
    },
    en: {
      title: 'My Appointments',
      description: 'View your past and upcoming appointments',
      newAppointment: 'New Appointment',
      bookingTitle: 'Schedule an Appointment',
      upcoming: 'Upcoming',
      past: 'Past',
      cancelled: 'Cancelled',
      noAppointments: 'No appointments',
      noAppointmentsDesc: 'You don\'t have any scheduled appointments yet.',
      inPerson: 'In Person',
      video: 'Video',
      phone: 'Phone',
      advisor: 'Advisor',
    },
  };

  const t = translations[language];

  // Fetch appointments when component loads
  useEffect(() => {
    const loadAppointments = async () => {
      if (!contactData || !user?.contactId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      try {
        // Determine which contact IDs to fetch appointments for
        const contactIds: string[] = [user.contactId];

        // If user is a representative, also fetch for family members
        if (contactData.isRepresentant && contactData.familyMembers) {
          contactData.familyMembers.forEach((member: any) => {
            if (member.contactid && member.contactid !== user.contactId) {
              contactIds.push(member.contactid);
            }
          });
        }

        logger.debug('Fetching appointments for contact IDs:', contactIds);

        const response = await fetchAppointments(contactIds);

        if (response.success) {
          // Convert Dynamics appointments to our Appointment interface
          const convertedAppointments: Appointment[] = response.appointments.map((apt: DynamicsAppointment) => {
            const scheduledStart = new Date(apt.scheduledstart);
            const scheduledEnd = new Date(apt.scheduledend);

            return {
              id: apt.activityid,
              title: apt.subject,
              date: apt.scheduledstart.split('T')[0], // Extract date part
              time: scheduledStart.toLocaleTimeString(language === 'fr' ? 'fr-CA' : 'en-CA', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              endTime: scheduledEnd.toLocaleTimeString(language === 'fr' ? 'fr-CA' : 'en-CA', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              type: getAppointmentType(apt),
              location: apt.location || undefined,
              joinUrl: apt.onlinemeetingjoinurl || undefined,
              advisor: apt._ownerid_value_formatted || 'N/A',
              status: getAppointmentStatus(apt),
              contactName: apt._regardingobjectid_value_formatted,
            };
          });

          // Sort by date (upcoming first, then past)
          convertedAppointments.sort((a, b) => {
            const dateA = new Date(a.date + ' ' + a.time);
            const dateB = new Date(b.date + ' ' + b.time);
            return dateB.getTime() - dateA.getTime();
          });

          setAppointments(convertedAppointments);
        } else {
          toast({
            title: language === 'fr' ? 'Erreur' : 'Error',
            description: response.error || (language === 'fr'
              ? 'Impossible de charger les rendez-vous'
              : 'Failed to load appointments'),
            variant: 'destructive',
          });
        }
      } catch (error) {
        logger.error('Error loading appointments:', error);
        toast({
          title: language === 'fr' ? 'Erreur' : 'Error',
          description: language === 'fr'
            ? 'Une erreur est survenue lors du chargement des rendez-vous'
            : 'An error occurred while loading appointments',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadAppointments();
  }, [contactData, user, language, toast]);

  const getTypeIcon = (type: Appointment['type']) => {
    switch (type) {
      case 'video':
        return <Video className="w-4 h-4" />;
      case 'phone':
        return <Phone className="w-4 h-4" />;
      case 'in-person':
        return <MapPin className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: Appointment['type']) => {
    switch (type) {
      case 'video':
        return t.video;
      case 'phone':
        return t.phone;
      case 'in-person':
        return t.inPerson;
    }
  };

  const getStatusBadge = (status: Appointment['status']) => {
    switch (status) {
      case 'upcoming':
        return <Badge variant="default">{t.upcoming}</Badge>;
      case 'past':
        return <Badge variant="secondary">{t.past}</Badge>;
      case 'cancelled':
        return <Badge variant="destructive">{t.cancelled}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return language === 'fr'
      ? date.toLocaleDateString('fr-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      : date.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                <CardTitle>{t.title}</CardTitle>
              </div>
              <CardDescription className="mt-1">{t.description}</CardDescription>
            </div>
            <Button onClick={() => setIsBookingModalOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              {t.newAppointment}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin text-primary" />
              <span className="ml-2 text-muted-foreground">
                {language === 'fr' ? 'Chargement des rendez-vous...' : 'Loading appointments...'}
              </span>
            </div>
          ) : appointments.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">{t.noAppointments}</h3>
              <p className="text-muted-foreground mb-6">{t.noAppointmentsDesc}</p>
              <Button onClick={() => setIsBookingModalOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                {t.newAppointment}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((appointment) => (
                <Card key={appointment.id} className="overflow-hidden">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-semibold text-lg">{appointment.title}</h3>
                            <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                              <Clock className="w-4 h-4" />
                              <span className="text-sm">
                                {formatDate(appointment.date)} • {appointment.time}
                              </span>
                            </div>
                          </div>
                          {getStatusBadge(appointment.status)}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-sm">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            {getTypeIcon(appointment.type)}
                            <span>{getTypeLabel(appointment.type)}</span>
                          </div>
                          {appointment.location && (
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <MapPin className="w-4 h-4" />
                              <span>{appointment.location}</span>
                            </div>
                          )}
                          <div className="text-muted-foreground">
                            {t.advisor}: <span className="font-medium">{appointment.advisor}</span>
                          </div>
                          {appointment.contactName && contactData?.isRepresentant && (
                            <div className="text-muted-foreground">
                              {language === 'fr' ? 'Pour' : 'For'}: <span className="font-medium">{appointment.contactName}</span>
                            </div>
                          )}
                        </div>

                        {/* Join button for video appointments */}
                        {appointment.type === 'video' && appointment.joinUrl && appointment.status === 'upcoming' && (
                          <div className="mt-2">
                            <Button
                              size="sm"
                              variant="default"
                              className="gap-2"
                              onClick={() => window.open(appointment.joinUrl, '_blank')}
                            >
                              <ExternalLink className="w-4 h-4" />
                              {language === 'fr' ? 'Rejoindre la réunion' : 'Join Meeting'}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Booking Modal with Microsoft Bookings iframe */}
      <Dialog open={isBookingModalOpen} onOpenChange={setIsBookingModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[1200px] h-[95vh] p-0 flex flex-col gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              {t.bookingTitle}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 px-6 pb-6 min-h-0">
            <iframe
              src="https://outlook.office.com/book/RAMQ@ramqprototype.onmicrosoft.com/?ismsaljsauthenabled"
              className="w-full h-full"
              style={{ border: 0 }}
              title={t.bookingTitle}
              allowFullScreen
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
