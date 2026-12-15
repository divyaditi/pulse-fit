import {
  Activity,
  CalendarDays,
  ClipboardCheck,
  Dumbbell,
  HeartPulse,
  MonitorCog,
  QrCode,
} from 'lucide-react';

import { roles } from './api/client.js';
import {
  EmptyState,
  MetricCard,
  PendingAction,
  QRPreview,
  StatusChip,
} from './ui/Primitives.jsx';

export const roleHomePaths = Object.freeze({
  [roles.management]: '/portal',
  [roles.developer]: '/diagnostics',
  [roles.desk]: '/desk',
  [roles.trainer]: '/schedules',
  [roles.member]: '/member',
});

export const navItems = Object.freeze([
  {
    path: '/portal',
    label: 'Branch operations',
    role: roles.management,
    icon: Activity,
  },
  {
    path: '/diagnostics',
    label: 'Diagnostics',
    role: roles.developer,
    icon: MonitorCog,
  },
  {
    path: '/desk',
    label: 'Check-in',
    role: roles.desk,
    icon: QrCode,
  },
  {
    path: '/schedules',
    label: 'Schedules',
    role: roles.trainer,
    icon: CalendarDays,
  },
  {
    path: '/member',
    label: 'My membership',
    role: roles.member,
    icon: HeartPulse,
  },
]);

export function getAuthorizedNav(role) {
  return navItems.filter((item) => item.role === role);
}

export function getHomePath(role) {
  return roleHomePaths[role] || '/';
}

function RouteHeading({ eyebrow, headingId, title, children }) {
  return (
    <div className="route-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={headingId}>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

export function BranchOperations() {
  return (
    <>
      <section className="management-hero" aria-labelledby="branch-title">
        <div>
          <p className="eyebrow">Gym Management</p>
          <h1 id="branch-title">Branch operations</h1>
          <p>
            Today&apos;s operating view is ready for attendance, coaching cover,
            and member service once live feature data is connected.
          </p>
        </div>
        <div className="hero-metrics" aria-label="Branch status preview">
          <MetricCard label="Capacity" value="68%" tone="success" />
          <MetricCard label="Pending tasks" value="12" tone="warning" />
        </div>
      </section>
      <section className="panel-grid" aria-label="Operations preview">
        <MetricCard
          icon={Dumbbell}
          label="Floor readiness"
          value="Open"
          detail="Equipment and studio checks queued for staff handoff."
          tone="success"
        />
        <MetricCard
          icon={ClipboardCheck}
          label="Policy tasks"
          value="3"
          detail="Manager approvals will appear here when workflow lands."
          tone="warning"
        />
      </section>
    </>
  );
}

export function Diagnostics() {
  return (
    <section className="surface-panel" aria-labelledby="diagnostics-title">
      <RouteHeading
        eyebrow="Developer"
        headingId="diagnostics-title"
        title="Diagnostics"
      >
        Operational probes are scoped to technical staff and avoid exposing
        member records in the shell.
      </RouteHeading>
      <div className="status-row">
        <StatusChip tone="success">API route ready</StatusChip>
        <StatusChip tone="neutral">Scoped access</StatusChip>
      </div>
      <PendingAction label="Worker visibility" status="Waiting for work queue feature" />
    </section>
  );
}

export function CheckIn() {
  return (
    <section className="panel-grid" aria-label="Desk check-in">
      <div className="surface-panel">
        <RouteHeading
          eyebrow="Front desk"
          headingId="check-in-title"
          title="Check-in"
        >
          QR scanning and walk-in lookup controls are staged for the desk role.
        </RouteHeading>
        <QRPreview />
      </div>
      <div className="surface-panel">
        <h3>Recent arrivals</h3>
        <div className="table-scroll" tabIndex="0" aria-label="Recent arrivals table">
          <table>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Status</th>
                <th scope="col">Time</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Live check-ins</td>
                <td><StatusChip tone="neutral">Pending</StatusChip></td>
                <td>--</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function Schedules() {
  return (
    <section className="surface-panel" aria-labelledby="schedules-title">
      <RouteHeading
        eyebrow="Trainer"
        headingId="schedules-title"
        title="Schedules"
      >
        Coaching appointments and floor assignments will populate this view.
      </RouteHeading>
      <EmptyState
        title="No sessions loaded"
        message="Trainer schedule data is not connected in this task."
      />
    </section>
  );
}

export function Membership() {
  return (
    <section className="surface-panel" aria-labelledby="membership-title">
      <RouteHeading
        eyebrow="Member"
        headingId="membership-title"
        title="My membership"
      >
        Membership status, plan details, and visit history stay scoped to the
        signed-in member.
      </RouteHeading>
      <div className="status-row">
        <StatusChip tone="success">Protected</StatusChip>
        <StatusChip tone="accent">Member app ready</StatusChip>
      </div>
    </section>
  );
}

export const routeComponents = Object.freeze({
  '/portal': BranchOperations,
  '/diagnostics': Diagnostics,
  '/desk': CheckIn,
  '/schedules': Schedules,
  '/member': Membership,
});

export function getRouteForPath(path) {
  return routeComponents[path] || null;
}
