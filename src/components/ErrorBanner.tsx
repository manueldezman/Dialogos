import { StatusNotice } from "@/components/StatusNotice";

type ErrorBannerProps = {
  message: string;
  onDismiss?: () => void;
};

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <StatusNotice
      actionLabel={onDismiss ? "Dismiss" : undefined}
      message={message}
      onAction={onDismiss}
    />
  );
}
