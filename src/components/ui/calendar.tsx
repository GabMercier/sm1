import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { fr, enUS } from "date-fns/locale";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/hooks/use-language";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  const { language } = useLanguage();
  const [month, setMonth] = React.useState<Date>(props.month || new Date());

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const monthsFr = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];

  // Use the app's language context instead of document.documentElement.lang
  const monthNames = language === 'fr' ? monthsFr : months;
  const selectedLocale = language === 'fr' ? fr : enUS;

  // Generate year options (from 1900 to current year + 1)
  const years = Array.from(
    { length: new Date().getFullYear() - 1900 + 2 },
    (_, i) => 1900 + i
  ).reverse();

  const handleMonthChange = (value: string) => {
    const newDate = new Date(month);
    newDate.setMonth(parseInt(value));
    setMonth(newDate);
  };

  const handleYearChange = (value: string) => {
    const newDate = new Date(month);
    newDate.setFullYear(parseInt(value));
    setMonth(newDate);
  };

  return (
    <div className="pointer-events-auto">
      {/* Month and Year Selectors */}
      <div className="flex justify-center items-center gap-2 px-3 pt-3 pb-2 pointer-events-auto">
        <Select value={month.getMonth().toString()} onValueChange={handleMonthChange}>
          <SelectTrigger className="w-[130px] h-8 text-sm pointer-events-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="pointer-events-auto max-h-[300px]">
            {monthNames.map((monthName, index) => (
              <SelectItem key={index} value={index.toString()} className="pointer-events-auto">
                {monthName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={month.getFullYear().toString()} onValueChange={handleYearChange}>
          <SelectTrigger className="w-[100px] h-8 text-sm pointer-events-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="pointer-events-auto max-h-[300px]">
            {years.map((year) => (
              <SelectItem key={year} value={year.toString()} className="pointer-events-auto">
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Calendar */}
      <DayPicker
        {...props}
        locale={selectedLocale}
        month={month}
        onMonthChange={setMonth}
        showOutsideDays={showOutsideDays}
        className={cn("p-3 pt-0 pointer-events-auto", className)}
        classNames={{
          months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0 pointer-events-auto",
          month: "space-y-4 pointer-events-auto",
          caption: "flex justify-center pt-1 relative items-center pointer-events-auto",
          caption_label: "text-sm font-medium pointer-events-auto hidden",
          nav: "space-x-1 flex items-center pointer-events-auto hidden",
          nav_button: cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 pointer-events-auto"
          ),
          nav_button_previous: "absolute left-1 pointer-events-auto",
          nav_button_next: "absolute right-1 pointer-events-auto",
          table: "w-full border-collapse space-y-1 pointer-events-auto",
          head_row: "flex pointer-events-auto",
          head_cell: "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem] pointer-events-auto",
          row: "flex w-full mt-2 pointer-events-auto",
          cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20 pointer-events-auto",
          day: cn(
            buttonVariants({ variant: "ghost" }),
            "h-9 w-9 p-0 font-normal aria-selected:opacity-100 pointer-events-auto cursor-pointer hover:bg-accent hover:text-accent-foreground transition-colors"
          ),
          day_range_end: "day-range-end pointer-events-auto",
          day_selected:
            "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground pointer-events-auto",
          day_today: "bg-accent text-accent-foreground font-semibold pointer-events-auto",
          day_outside:
            "day-outside text-muted-foreground/50 opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30 pointer-events-auto",
          day_disabled: "text-muted-foreground/30 opacity-50 pointer-events-none cursor-not-allowed",
          day_range_middle: "aria-selected:bg-accent aria-selected:text-accent-foreground pointer-events-auto",
          day_hidden: "invisible pointer-events-none",
          ...classNames,
        }}
        components={{
          IconLeft: ({ ..._props }) => <ChevronLeft className="h-4 w-4" />,
          IconRight: ({ ..._props }) => <ChevronRight className="h-4 w-4" />,
        }}
      />
    </div>
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
