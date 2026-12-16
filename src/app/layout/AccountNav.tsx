import { NavLink } from "react-router-dom";
import { useProfile } from "@/features/profile/useProfile";

const LINKS = [
  { to: "/bookings", label: "Bookings" },
  { to: "/lend", label: "My listings" },
  { to: "/account/payouts", label: "Payouts" },
  { to: "/account/addresses", label: "Addresses" },
  { to: "/trust", label: "Trust Center" },
];

export function AccountNav() {
  const profile = useProfile();
  return (
    <nav className="account-nav" aria-label="Account">
      {LINKS.map((link) => (
        <NavLink key={link.to} to={link.to} className="account-nav__link">
          {link.label}
        </NavLink>
      ))}
      <NavLink to="/account/profile" className="account-nav__link account-nav__profile">
        {profile.data?.displayName ?? "Profile"}
      </NavLink>
    </nav>
  );
}
