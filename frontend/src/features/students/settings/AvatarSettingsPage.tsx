import { ArrowLeft, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect } from "react";
import { StudentAvatar } from "../avatar/StudentAvatar";
import {
  registeredStudentAvatarCount,
  studentAvatarRegistry,
  studentCharacterIds,
} from "../avatar/avatarRegistry";
import { useStudentAvatarStore } from "../avatar/avatarStore";

export function AvatarSettingsPage() {
  useEffect(() => {
    document.title = "Avatar settings | SkillMatch";
  }, []);

  const selectedCharacterId = useStudentAvatarStore(
    (state) => state.selectedCharacterId,
  );
  const selectCharacter = useStudentAvatarStore(
    (state) => state.selectCharacter,
  );

  return (
    <section aria-labelledby="avatar-settings-title">
      <header className="student-page-header">
        <Link className="back-link" to="/app/settings">
          <ArrowLeft aria-hidden="true" size={18} />
          <span>Settings</span>
        </Link>
        <h1 id="avatar-settings-title">Choose your character</h1>
        <p><span>{registeredStudentAvatarCount} original characters</span>. Your selection is saved in this browser.</p>
      </header>

        <div aria-label="Student characters" className="avatar-grid" role="group">
          {studentCharacterIds.map((characterId) => {
            const character = studentAvatarRegistry[characterId];
            const isSelected = selectedCharacterId === characterId;

            return (
              <button
                aria-label={`Select ${character.name}`}
                aria-pressed={isSelected}
                className={`avatar-option${isSelected ? " avatar-option--selected" : ""}`}
                key={characterId}
                onClick={() => selectCharacter(characterId)}
                type="button"
              >
                <StudentAvatar
                  characterId={characterId}
                  className="student-avatar--selection"
                  size="large"
                />
                <span className="avatar-option__label">
                  {character.name}
                  {isSelected && <Check aria-label="Selected" size={16} />}
                </span>
              </button>
            );
          })}
        </div>
    </section>
  );
}
