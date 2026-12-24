import { useToast } from '@/shared/toastStore';
import './ToastLine.css';

/** Says something for a moment at the bottom of the window. */
export function ToastLine() {
  const toast = useToast(state => state.toast);
  return (
    <div className="toast" role="status" data-shown={toast !== null}>
      {toast?.text}
      {toast?.link && (
        <a href={toast.link.href} target="_blank" rel="noreferrer">
          {toast.link.label}
        </a>
      )}
    </div>
  );
}
