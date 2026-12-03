import { useId, useState } from "react";
import { Eyebrow } from "@/components/ui/paper";
import {
  ChoiceCard,
  Field,
  PhotoUpload,
  PillGroup,
  RatingScale,
  SectionTitle,
} from "@/components/feedback/fields";
import { inputClass, textareaClass } from "@/components/feedback/styles";
import { schools } from "@/data/schools";
import { submitFeedback } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const schoolNames = schools.map((s) => s.name).sort((a, b) => a.localeCompare(b));

const activities = [
  ["Voice-letter drive", "Recording or writing letters"],
  ["Glasses collection drive", "Collecting donated eyeglasses"],
  ["Eye health campaign or class", "Teaching or raising awareness"],
  ["Story interview", "Talking with a visually impaired person"],
  ["Fundraiser", "Raising money for eye care"],
  ["Eye camp or screening", "Helping at a screening or camp"],
  ["Direct volunteering", "Reading, tech help, companionship"],
  ["Other", "Type it in below"],
];

const durations = [
  "Less than 30 minutes",
  "30 minutes–1 hour",
  "1–2 hours",
  "2–3 hours",
  "3–4 hours",
  "More than 4 hours",
];

const copy = {
  member: {
    eyebrow: "Anonymous",
    title: "How was your Sightshare activity?",
    intro: "Your answers are anonymous. They help chapters plan better activities.",
    activity: "What event did you volunteer for?",
    rating: "Overall, how would you rate the event?",
    noun: "reflection",
  },
  leader: {
    eyebrow: "Chapter leaders",
    title: "Report your chapter’s event",
    intro:
      "One report per event, from the chapter leader. Your totals feed Sightshare’s chapter-wide numbers.",
    activity: "What event was it?",
    rating: "Overall, how did the event go?",
    noun: "report",
  },
};

export default function Feedback() {
  const ids = useId();
  const id = (name) => `${ids}-${name}`;

  const [role, setRole] = useState("member");
  const [customSchool, setCustomSchool] = useState(false);
  const [activity, setActivity] = useState("");
  const [photos, setPhotos] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [error, setError] = useState("");
  // Changing this key rebuilds the form with empty fields after a submit
  const [formKey, setFormKey] = useState(0);

  const leader = role === "leader";
  const text = copy[role];

  const switchRole = (next) => {
    setRole(next);
    setStatus("idle");
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus("sending");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await submitFeedback(data, leader ? photos : []);
    } catch (err) {
      setError(err.message);
      setStatus("error");
      return;
    }
    // Clear the answers but keep the chosen role
    setFormKey((k) => k + 1);
    setCustomSchool(false);
    setActivity("");
    setPhotos([]);
    setStatus("sent");
    requestAnimationFrame(() =>
      document
        .getElementById(id("status"))
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  return (
    <section className="mx-auto w-full max-w-[720px] px-5 pt-9 pb-4 sm:px-8 md:pt-14">
      <form key={formKey} onSubmit={handleSubmit}>
        <Eyebrow className="mb-2.5">{text.eyebrow}</Eyebrow>
        <h1 className="heading mb-2 text-ink">{text.title}</h1>
        <p className="mb-[34px] text-base text-slate sm:mb-[43px]">{text.intro}</p>

        {/* Chapter */}
        <Field label="What Sightshare chapter are you part of?" id={id("school")}>
          <select
            id={id("school")}
            name="school"
            defaultValue=""
            disabled={customSchool}
            required={!customSchool}
            className={cn(inputClass, "sm:w-[361px]")}
          >
            <option value="" disabled>
              Select your school
            </option>
            {schoolNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={customSchool}
            onClick={() => setCustomSchool((v) => !v)}
            className={cn(
              "mt-2.5 block min-h-[42px] cursor-pointer rounded-[10px] border px-3.5 text-sm text-brand-deep transition-colors duration-150 hover:border-brand hover:bg-[#f3f7fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              customSchool ? "border-brand bg-[#f3f7fc]" : "border-ash",
            )}
          >
            {customSchool ? "Choose from the school list" : "My school isn’t listed"}
          </button>
          {customSchool && (
            <div className="mt-2.5 grid max-w-[530px] gap-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(120px,1fr)]">
              <input
                name="school_name"
                aria-label="School name"
                placeholder="School name"
                required
                className={inputClass}
              />
              <input
                name="school_state"
                aria-label="School state"
                placeholder="State"
                required
                className={inputClass}
              />
            </div>
          )}
        </Field>

        {/* Role */}
        <Field label="Who’s submitting?" group>
          <div className="grid gap-[9px] sm:grid-cols-2">
            <ChoiceCard
              name="role"
              value="leader"
              size="lg"
              showCheck
              title="I’m a chapter leader"
              description="Reporting a whole chapter event: totals, volunteers and how it went."
              checked={leader}
              onChange={() => switchRole("leader")}
            />
            <ChoiceCard
              name="role"
              value="member"
              size="lg"
              showCheck
              title="I’m a member"
              description="Sharing my own experience. Anonymous."
              checked={!leader}
              onChange={() => switchRole("member")}
            />
          </div>
        </Field>

        {leader && <SectionTitle>Event basics</SectionTitle>}

        <Field label="When did this event take place?" id={id("date")}>
          <input id={id("date")} name="event_date" type="date" required className={inputClass} />
        </Field>

        <Field label={text.activity} group>
          <div className="grid gap-2 sm:grid-cols-2">
            {activities.map(([title, description]) => (
              <ChoiceCard
                key={title}
                name="activity"
                value={title}
                title={title}
                description={description}
                required
                onChange={() => setActivity(title)}
              />
            ))}
          </div>
        </Field>

        {activity === "Other" && (
          <Field label="What type of event was it?" id={id("other")}>
            <input
              id={id("other")}
              name="activity_other"
              placeholder="Type the event or activity"
              required
              className={inputClass}
            />
          </Field>
        )}

        {leader && (
          <>
            <Field label="Partner organization" id={id("partner")} optional>
              <input
                id={id("partner")}
                name="partner"
                placeholder="e.g. a local center for the blind"
                className={inputClass}
              />
            </Field>

            <SectionTitle>Event totals</SectionTitle>

            <Field label="How many volunteers came?" id={id("volunteers")}>
              <input
                id={id("volunteers")}
                name="volunteers"
                type="number"
                min="0"
                placeholder="e.g. 12"
                required
                className={inputClass}
              />
            </Field>

            <Field
              label="Anything else worth counting?"
              id={id("extra")}
              hint="Optional · Money raised, donations, sign-ups, new members"
              optional
            >
              <input
                id={id("extra")}
                name="other_totals"
                placeholder="e.g. $120 raised, 30 bracelets sold, 2 new members joined"
                className={inputClass}
              />
            </Field>

            <SectionTitle>How it went</SectionTitle>
          </>
        )}

        <Field label={text.rating} hint="1 = Poor, 5 = Excellent" group>
          <RatingScale required />
        </Field>

        {!leader && (
          <>
            <Field label="How long was your event?" id={id("duration")}>
              <select
                id={id("duration")}
                name="duration"
                defaultValue=""
                required
                className={cn(inputClass, "sm:w-[361px]")}
              >
                <option value="" disabled>
                  Select duration
                </option>
                {durations.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>

            <Field label="Was this your first Sightshare activity?" group>
              <PillGroup name="first_activity" options={["Yes", "No"]} required />
            </Field>

            <Field label="I felt prepared for this activity" group>
              <PillGroup
                name="prepared"
                options={["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"]}
                required
              />
            </Field>
          </>
        )}

        <Field
          label="What went well at this event, and what could be improved for next time?"
          id={id("wentWell")}
        >
          <textarea id={id("wentWell")} name="went_well" required className={textareaClass} />
        </Field>

        {leader ? (
          <>
            <Field label="Would your chapter run this again?" group>
              <PillGroup name="again" options={["Yes", "Maybe", "No"]} required />
            </Field>
            <Field
              label="Upload photos"
              id={id("photos")}
              hint="Optional · JPG or PNG, up to 10 photos"
              optional
            >
              <PhotoUpload id={id("photos")} files={photos} onChange={setPhotos} />
            </Field>
          </>
        ) : (
          <>
            <Field label="Would you volunteer at an event like this again?" group>
              <PillGroup name="again" options={["Yes", "Maybe", "No"]} required />
            </Field>
            <Field
              label="What’s one thing you learned or something that stuck with you?"
              id={id("learned")}
              optional
            >
              <textarea id={id("learned")} name="learned" className={textareaClass} />
            </Field>
            <Field
              label="Is there anything else you’d like us to know?"
              id={id("anythingElse")}
              optional
            >
              <textarea id={id("anythingElse")} name="anything_else" className={textareaClass} />
            </Field>
          </>
        )}

        <div className="mt-11 flex flex-col items-stretch gap-5 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-end">
          <div id={id("status")} role="status" className="sm:mr-auto">
            {status === "sent" && (
              <p className="text-[#385b5a]">
                Thank you — your {text.noun} has been submitted.
              </p>
            )}
            {status === "error" && (
              <p className="text-destructive">
                Couldn’t send your {text.noun} ({error}). Your answers are still
                here — please try again.
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={status === "sending"}
            className="h-[46px] min-w-[186px] shrink-0 cursor-pointer rounded-[10px] bg-brand px-6 text-[15px] text-ivory transition-[background-color,transform] duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:translate-y-px disabled:cursor-wait disabled:opacity-70"
          >
            {status === "sending" ? "Sending…" : `Submit ${text.noun}`}
          </button>
        </div>
      </form>
    </section>
  );
}
