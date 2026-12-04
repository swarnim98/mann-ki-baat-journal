import SettingsActions from "./settings-actions";

export default function SettingsPage() {
  return (
    <div className="space-y-8 max-w-md">
      <div>
        <h1 className="text-lg font-semibold mb-1">Settings &amp; privacy</h1>
        <p className="text-sm text-neutral-500">
          Your journal content is encrypted at rest. Pattern Scan only ever runs
          when you ask for it — never in the background.
        </p>
      </div>

      <SettingsActions />
    </div>
  );
}
