import { useEffect, useState } from "react";
import { navIconMap } from "../../super-admin/components/icons/NavIcons";
import LogoutConfirmModal from "./LogoutConfirmModal";
import {
  ExpandableNav,
  LoginAsCard,
  SchoolNavItem,
  SchoolSubNavItem,
  SchoolSidebarShell,
  useSchoolSidebarStyles,
} from "./schoolSidebarShared";

const financeNavItems = ["Dashboard", "Purchase Management", "Furniture & Assets", "Fees Management", "Reports"];
const financeFeeSubpages = ["Fine Management", "Refund Management"];

export default function Sidebar({ selected, onSelect, onLogout, dark = true, entering = false, user = null, mobileOpen = false, onCloseMobile }) {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [feeMenuOpen, setFeeMenuOpen] = useState(false);
  const styles = useSchoolSidebarStyles(dark);
  const isFeeSubpageActive = financeFeeSubpages.includes(selected);
  const feeParentActive = selected === "Fees Management" || isFeeSubpageActive;

  useEffect(() => {
    if (isFeeSubpageActive) setFeeMenuOpen(true);
  }, [isFeeSubpageActive]);

  return (
    <>
      <SchoolSidebarShell
        dark={dark}
        entering={entering}
        brandTitle="High School"
        brandSubtitle="Finance Portal"
        mobileOpen={mobileOpen}
        onCloseMobile={onCloseMobile}
        logoutButton={
          <LoginAsCard
            dark={dark}
            roleLabel={user?.fullName || "Finance Manager"}
            user={user}
            onLogout={() => setShowLogoutConfirm(true)}
          />
        }
      >
        {financeNavItems.map((item) => {
          if (item === "Fees Management") {
            const FeeIcon = navIconMap[item] || navIconMap["Fee Management"];
            return (
              <ExpandableNav
                key={item}
                {...styles}
                active={feeParentActive}
                label="Fees Management"
                icon={FeeIcon}
                menuOpen={feeMenuOpen}
                onNavigate={() => {
                  onSelect(item);
                  setFeeMenuOpen(true);
                }}
                onToggle={() => setFeeMenuOpen((open) => !open)}
                ariaExpand="Expand fee pages"
                ariaCollapse="Collapse fee pages"
              >
                {financeFeeSubpages.map((child) => {
                  const ChildIcon = navIconMap[child];
                  return (
                    <SchoolSubNavItem
                      key={child}
                      dark={dark}
                      iconIdle={styles.iconIdle}
                      active={selected === child}
                      onClick={() => onSelect(child)}
                      icon={ChildIcon}
                      label={child}
                    />
                  );
                })}
              </ExpandableNav>
            );
          }

          const Icon = navIconMap[item] || navIconMap["Fee Management"];
          return (
            <SchoolNavItem
              key={item}
              {...styles}
              active={selected === item}
              onClick={() => onSelect(item)}
              icon={Icon}
              label={item}
            />
          );
        })}
      </SchoolSidebarShell>

      <LogoutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          onLogout();
        }}
      />
    </>
  );
}
