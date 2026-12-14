import type { ProfileInput } from "./profile";

/** QA profiles: different roles, proof types, copy lengths and one non-English profile. */
export const sampleProfiles: ProfileInput[] = [
  {
    id: "data-engineer", name: "Sample Data Engineer", role: "Senior Data Engineer", company: "a logistics scale-up",
    industry: "data / logistics", language: "en", audience: "logistics and operations leaders",
    value: "Builds reliable data pipelines and dashboards that leadership actually trusts.",
    achievements: ["Cut reporting time from 3 days to 2 hours", "Migrated 40 pipelines to dbt + Snowflake"],
    skills: ["SQL", "dbt", "Snowflake", "Airflow"], clientsCount: 50,
  },
  {
    id: "sales-director", name: "Sample Sales Director", role: "Sales Director EMEA", company: "a B2B SaaS company",
    industry: "B2B SaaS sales", language: "en", audience: "revenue leaders and founders",
    value: "Builds and coaches enterprise sales teams that hit quota quarter after quarter.",
    achievements: ["Grew EMEA ARR from €4M to €19M", "Hired and coached 35 AEs"],
    skills: ["Enterprise sales", "Team building", "Forecasting"],
    stats: [{ value: "€19M", label: "ARR built" }, { value: "35", label: "AEs coached" }],
  },
  {
    id: "freelance-designer", name: "Exemple Designer", role: "Designer freelance", industry: "design de marque",
    language: "fr", audience: "startups et PME",
    value: "Je crée des identités visuelles et des sites qui donnent envie de travailler avec vous.",
    achievements: ["60 marques accompagnées", "Sites livrés en 3 semaines"],
    skills: ["Identité visuelle", "Webdesign", "Figma"], clients: ["Northwind", "Contoso", "Fabrikam"],
  },
  {
    id: "hr-manager", name: "Sample HR Manager", role: "HR Manager", company: "a 600-person manufacturer",
    industry: "human resources", language: "en", audience: "employees and hiring managers",
    value: "Makes hiring faster and onboarding human for a growing manufacturing team.",
    achievements: ["Time-to-hire down 38%", "Onboarding NPS from 21 to 64"],
    skills: ["Talent acquisition", "Onboarding", "People analytics"], clientsCount: 120,
  },
];
