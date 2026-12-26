import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Brain,
  FileText,
  Settings,
  User,
  ArrowLeft,
} from "lucide-react";
import {
  Sidebar as AnimatedSidebar,
  SidebarBody,
  SidebarLink,
  type SidebarLinkItem,
} from "@/components/ui/sidebar";
import { BrandLogo, BrandMark } from "@/components/ui/BrandLogo";
import { useAuth } from "../context/AuthContext";

const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { username } = useAuth();
  const [open, setOpen] = useState(false);

  const navLinks: SidebarLinkItem[] = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: <LayoutDashboard className="h-[17px] w-[17px] flex-shrink-0" />,
    },
    {
      label: "Notes",
      href: "/notes",
      icon: <BookOpen className="h-[17px] w-[17px] flex-shrink-0" />,
    },
    {
      label: "AI Interview",
      href: "/AIInterview",
      icon: <Brain className="h-[17px] w-[17px] flex-shrink-0" />,
    },
    {
      label: "Resume Quiz",
      href: "/quize",
      icon: <FileText className="h-[17px] w-[17px] flex-shrink-0" />,
    },
  ];

  return (
    <AnimatedSidebar open={open} setOpen={setOpen}>
      <SidebarBody className="justify-between gap-6">
        <div className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
          <div className="pb-4 mb-2 border-b border-white/[0.06] px-1">
            <Link to="/dashboard" className="inline-flex items-center">
              {open ? <BrandLogo /> : <BrandMark />}
            </Link>
          </div>

          <nav className="mt-2 flex flex-col gap-1">
            {navLinks.map((link) => (
              <SidebarLink
                key={link.href}
                link={link}
                active={location.pathname === link.href}
              />
            ))}
          </nav>
        </div>

        <div className="pt-3 border-t border-white/[0.06] flex flex-col gap-1">
          <SidebarLink
            link={{
              label: "Settings",
              href: "/dashboard",
              icon: <Settings className="h-[16px] w-[16px] flex-shrink-0" />,
              onClick: () => {},
            }}
          />
          <SidebarLink
            link={{
              label: username || "Guest",
              href: "/auth",
              icon: (
                <div className="h-[18px] w-[18px] rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center shrink-0">
                  <User className="h-2.5 w-2.5 text-zinc-300" />
                </div>
              ),
            }}
          />
          <SidebarLink
            link={{
              label: "Home",
              href: "/",
              icon: <ArrowLeft className="h-[16px] w-[16px] flex-shrink-0" />,
              onClick: () => navigate("/"),
            }}
          />
        </div>
      </SidebarBody>
    </AnimatedSidebar>
  );
};

export default Sidebar;
