/** Re-mounted on every navigation, so each page's blocks animate in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="stagger space-y-5">{children}</div>;
}
