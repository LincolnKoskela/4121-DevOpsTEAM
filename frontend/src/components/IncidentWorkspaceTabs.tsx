import { ReactNode, useState } from 'react';

type WorkspaceSection = {
  id: string;
  label: string;
  icon: string;
  content: ReactNode;
  preserve?: boolean;
};

type Props = {
  sections: WorkspaceSection[];
};

export default function IncidentWorkspaceTabs({
  sections
}: Props) {
  const [selected, setSelected] = useState('overview');

  const active = sections.some(item => item.id === selected)
    ? selected
    : sections[0]?.id;

  return (
    <div className="ic-workspace-tabs">
      <nav
        className="ic-workspace-navigation"
        aria-label="Incident workspace navigation"
      >
        {sections.map(section => (
          <button
            type="button"
            key={section.id}
            className={`ic-workspace-tab ${
              active === section.id ? 'is-active' : ''
            }`}
            aria-pressed={active === section.id}
            aria-controls={`workspace-${section.id}`}
            onClick={() => setSelected(section.id)}
          >
            <span aria-hidden="true">{section.icon}</span>
            {section.label}
          </button>
        ))}
      </nav>

      {sections.map(section =>
        (active === section.id || section.preserve) && (
          <div
            key={section.id}
            id={`workspace-${section.id}`}
            className="ic-workspace-tab-content"
            hidden={active !== section.id}
          >
            {section.content}
          </div>
        )
      )}
    </div>
  );
}
