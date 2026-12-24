import { Outlet } from 'react-router';
import { ToastLine } from './ToastLine';
import { TopBar } from './TopBar';

/** What is on screen on every page: the bar at the top, and the page under it. */
export function AppShell() {
  return (
    <>
      <TopBar />
      <Outlet />
      <ToastLine />
    </>
  );
}
