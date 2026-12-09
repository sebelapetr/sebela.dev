import { mainContentId, SiteHeader } from "../../_shared";
import { SiteFooter } from "../../pages";
import type { HomepageProfile } from "../../profile";
import { ProfileStructuredData } from "../../seo";
import { Contact } from "../components/contact";
import { ExperienceSnapshot } from "../components/experience-snapshot";
import { Hero } from "../components/hero";
import { Now } from "../components/now";
import { SelectedWork } from "../components/selected-work";
import { ServicesSummary } from "../components/services-summary";
import { Testimonial } from "../components/testimonial";
import { WhatIDo } from "../components/what-i-do";
import { toExperienceSnapshot } from "../data/experience-snapshot";
import { toNow } from "../data/now";
import { toSelectedWork } from "../data/selected-work";
import { toServicesSummary } from "../data/services-summary";
import { toHomepageTestimonial } from "../data/testimonial";

/**
 * The whole homepage in the PRD's order: the hero, What I do, the selected work, the experience
 * snapshot with the CV's actions, the selected testimonial, Now, the services in short, the
 * closing contact block and the footer, with the profile's structured data. What I do, Selected
 * work, the testimonial, Now and the services are left out when they have no content; the
 * snapshot's career length is counted to today.
 */
export function HomepageTemplate({ profile }: { readonly profile: HomepageProfile }) {
  const selectedWork = toSelectedWork(profile.projects, profile.explorations, profile.covers);
  const snapshot = toExperienceSnapshot(profile, new Date());
  const now = toNow(profile.currentFocus, profile.explorations, profile.currentLearning);
  const services = toServicesSummary(profile.services);
  const testimonial = toHomepageTestimonial(profile.selectedTestimonial);
  return (
    <>
      <ProfileStructuredData profile={profile} />
      <SiteHeader name={profile.name} />
      <main
        id={mainContentId}
        className="layout-page flex flex-1 flex-col gap-24 py-12 sm:py-20 md:gap-32"
      >
        <Hero profile={profile} />
        {profile.focusAreas.length === 0 ? null : <WhatIDo areas={profile.focusAreas} />}
        {selectedWork.length === 0 ? null : <SelectedWork items={selectedWork} />}
        <ExperienceSnapshot snapshot={snapshot} cvPdf={profile.cvPdf} />
        {testimonial === null ? null : <Testimonial testimonial={testimonial} />}
        {now === null ? null : <Now now={now} />}
        {services.length === 0 ? null : <ServicesSummary services={services} />}
        <Contact contact={profile.contact} />
      </main>
      <SiteFooter name={profile.name} />
    </>
  );
}
