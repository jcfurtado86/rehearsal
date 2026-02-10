import React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";

interface ChatSidebarProps {
    isOpen: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    isFullWidth?: boolean;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
    isOpen,
    onToggle,
    children,
    isFullWidth = false,
}) => {
    // Full width mode: render as main content area instead of sidebar
    if (isFullWidth) {
        return (
            <div className="flex-1 flex flex-col h-full bg-white">
                {children}
            </div>
        );
    }

    // Sidebar mode: render as collapsible sidebar on the right
    return (
        <>
            {/* Toggle Button */}
            <button
                onClick={onToggle}
                className={`fixed top-1/2 -translate-y-1/2 z-50 p-2 bg-white border border-gray-200 shadow-lg rounded-l-xl transition-all duration-300 ${isOpen ? "right-80 lg:right-[400px]" : "right-0"
                    }`}
                title={isOpen ? "Close Chat" : "Open Chat"}
            >
                {isOpen ? (
                    <ChevronRightIcon className="w-5 h-5 text-gray-600" />
                ) : (
                    <ChevronLeftIcon className="w-5 h-5 text-gray-600" />
                )}
            </button>

            {/* Sidebar Panel */}
            <aside
                className={`fixed top-16 right-0 bottom-0 z-40 bg-white border-l border-gray-200 transition-all duration-300 shadow-xl flex flex-col ${isOpen ? "w-80 lg:w-[400px]" : "w-0 overflow-hidden"
                    }`}
            >
                <div className="flex-1 flex flex-col h-full min-w-[320px] lg:min-w-[400px]">
                    {children}
                </div>
            </aside>
        </>
    );
};
