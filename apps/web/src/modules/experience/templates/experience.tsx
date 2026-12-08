import { Timeline } from "@sebela/ui/components/timeline";

import {
  careerYears,
  CvActions,
  toEducationSections,
  mainContentId,
  SiteHeader,
} from "../../_shared";
import { SiteFooter } from "../../pages";
import type { ExperienceContent } from "../../profile";
import { EducationSectionList } from "../components/education";
import { DisciplineSection } from "../components/disciplines";
import { ExperienceEntry } from "../components/experience-entry";
import { IndependentRd } from "../components/independent-rd";
import { toDisciplines } from "../data/disciplines";
import { toExplorationRows } from "../data/explorations";
import { toTechnologyGroups } from "../data/technologies";
import { TECHNOLOGY_LOGO_KEYS } from "../data/technology-logos";
import { toTimelineEntries } from "../data/timeline";
import { deepLinkIndex, movedLinks } from "../stores/deep-link";
import { DisclosuresProvider } from "../stores/disclosures";
import { ExperienceStructuredData } from "../../seo";

/**
 * The experience page: the person's headline and length of career, the CV's actions (the PDF's
 * download and its date when there is one, and the live CV), every published experience on one
 * timeline in the API's order with its projects and the links to their case studies' own pages,
 * then the independent R&D, Software engineering and AI engineering (each with its focus topics and
 * its stack), and the education as Education, Certifications, Courses and Milestones, each left
 * out when there is nothing to show.
 * A link to an experience, a project, an exploration or a technology group opens what encloses it;
 * a case study's old anchor goes on to its own page. Without experiences the page says so.
 */
export function ExperienceTemplate({ content }: { readonly content: ExperienceContent }) {
  const entries = toTimelineEntries(content.experiences, content.logos, content.authorPhotos);
  const explorations = toExplorationRows(content.explorations);
  const technologies = toTechnologyGroups(content.technologies, TECHNOLOGY_LOGO_KEYS);
  const disciplines = toDisciplines({
    technologyGroups: technologies,
    engineeringFocus: content.engineeringFocus,
    aiEngineeringFocus: content.aiEngineeringFocus,
  });
  const educationSections = toEducationSections(content.education, content.logos);
  const years = careerYears(content.careerStartedOn, new Date());
  return (
    <>
      <ExperienceStructuredData content={content} />
      <SiteHeader name={content.name} />
      <main
        id={mainContentId}
        className="layout-page flex flex-1 flex-col gap-24 py-12 sm:py-20 md:gap-32"
      >
        <header className="flex max-w-3xl flex-col gap-6">
          <h1 className="flex flex-col gap-3">
            <span className="type-label">{content.name}</span>
            <span className="type-title">Experience</span>
          </h1>
          <div className="type-lead flex flex-col gap-2">
            <p>{content.headline}</p>
            {years === null ? null : (
              <p>
                {String(years)} {years === 1 ? "year" : "years"} of professional experience
              </p>
            )}
          </div>
          <CvActions pdf={content.cvPdf} />
        </header>
        <DisclosuresProvider
          index={deepLinkIndex({ timeline: entries, explorations, technologies })}
          moved={movedLinks({ timeline: entries, explorations, technologies })}
          initiallyOpen={entries.filter((entry) => entry.current).map((entry) => entry.anchor)}
        >
          {entries.length === 0 ? (
            <p className="text-muted-foreground">No experience is published yet.</p>
          ) : (
            <Timeline aria-label="Career timeline" className="max-w-3xl">
              {entries.map((entry) => (
                <ExperienceEntry key={entry.slug} entry={entry} />
              ))}
            </Timeline>
          )}
          {explorations.length === 0 ? null : <IndependentRd explorations={explorations} />}
          {disciplines.map((discipline) => (
            <DisciplineSection key={discipline.key} discipline={discipline} />
          ))}
        </DisclosuresProvider>
        {educationSections.map((section) => (
          <EducationSectionList key={section.kind} section={section} />
        ))}
      </main>
      <SiteFooter name={content.name} />
    </>
  );
}
