import { useState } from "react";
import { Checkbox } from "@/components/common/Checkbox";
import { useToast } from "@/components/common/Toast";

type Preference = "bookingUpdates" | "messages" | "tips";

const LABELS: Record<Preference, { label: string; description: string }> = {
  bookingUpdates: { label: "Booking updates", description: "Requests, approvals, payments and returns." },
  messages: { label: "Messages", description: "When a renter or lender writes to you." },
  tips: { label: "Tips and offers", description: "Now and then, never more than once a week." },
};

// TODO: persist once the notifications service has an endpoint. Local only for now.
export function NotificationPreferences() {
  const toast = useToast();
  const [prefs, setPrefs] = useState<Record<Preference, boolean>>({ bookingUpdates: true, messages: true, tips: false });

  return (
    <section className="card stack" aria-labelledby="notification-heading">
      <h2 id="notification-heading">Email notifications</h2>
      {(Object.keys(LABELS) as Preference[]).map((key) => (
        <Checkbox
          key={key}
          label={LABELS[key].label}
          description={LABELS[key].description}
          checked={prefs[key]}
          onChange={(checked) => {
            setPrefs({ ...prefs, [key]: checked });
            toast.success("Preferences saved");
          }}
        />
      ))}
    </section>
  );
}
