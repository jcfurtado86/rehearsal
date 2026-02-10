import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Scroll utilities for mobile devices
export const scrollUtils = {
  // Smooth scroll to a specific element
  scrollToElement: (elementId: string, options: ScrollIntoViewOptions = {}) => {
    const element = document.getElementById(elementId);
    if (element) {
      element.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        ...options
      });
    }
  },

  // Scroll to bottom of a container
  scrollToBottom: (containerRef: React.RefObject<HTMLElement | null>, smooth = true) => {
    if (containerRef.current) {
      const scrollOptions: ScrollToOptions = {
        top: containerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      };
      containerRef.current.scrollTo(scrollOptions);
    }
  },

  // Check if element is visible in viewport
  isElementVisible: (element: HTMLElement): boolean => {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
  },

  // Get current scroll position
  getScrollPosition: (containerRef: React.RefObject<HTMLElement>): number => {
    return containerRef.current?.scrollTop || 0;
  },

  // Check if we're near the bottom of scroll
  isNearBottom: (containerRef: React.RefObject<HTMLElement>, threshold = 100): boolean => {
    if (!containerRef.current) return false;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    return scrollTop + clientHeight >= scrollHeight - threshold;
  }
};

// Mobile device utilities
export const mobileUtils = {
  // Check if mobile device
  isMobile: (): boolean => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  },

  // Check if iOS
  isIOS: (): boolean => {
    return /iPad|iPhone|iPod/.test(navigator.userAgent);
  },

  // Check if Android
  isAndroid: (): boolean => {
    return /Android/.test(navigator.userAgent);
  },

  // Get viewport height
  getViewportHeight: (): number => {
    return window.innerHeight;
  },

  // Get mobile viewport height considering navigation bar
  getMobileViewportHeight: (): number => {
    return window.visualViewport?.height || window.innerHeight;
  }
};

// Touch event utilities
export const touchUtils = {
  // Prevent zoom on inputs
  preventZoom: (event: TouchEvent) => {
    if (event.touches.length > 1) {
      event.preventDefault();
    }
  },

  // Improve scroll experience on iOS
  enableSmoothScroll: () => {
    (document.documentElement.style as any).webkitOverflowScrolling = 'touch';
  }
};
