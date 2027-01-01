import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

function nameToEmail(name: string, domain: string): string {
  if (name === "Paul Babalola") return "paul.babalola@payaza.africa";
  const clean = name.toLowerCase()
    .replace(/'/g, "").replace(/[-]/g, " ").replace(/[^a-z\s]/g, "")
    .trim().replace(/\s+/g, " ");
  const parts = clean.split(" ").filter(Boolean);
  return parts.length === 1 ? `${parts[0]}@${domain}` : `${parts[0]}.${parts[parts.length - 1]}@${domain}`;
}

const ORG_CONFIGS = [
  { name: "78 Group",            slug: "78-group",            domain: "78group.com" },
  { name: "Payaza",              slug: "payaza",              domain: "payaza.africa" },
  { name: "Bank78",              slug: "bank78",              domain: "bank78.ng" },
  { name: "Kore78",              slug: "kore78",              domain: "kore78.com" },
  { name: "Blaaiz",              slug: "blaaiz",              domain: "blaaiz.com" },
  { name: "Rove10",              slug: "rove10",              domain: "rove10.co" },
  { name: "Rove VV",             slug: "rove-vv",             domain: "rovevv.com" },
  { name: "Shopaza",             slug: "shopaza",             domain: "shopaza.com" },
  { name: "Eventporte",          slug: "eventporte",          domain: "eventporte.com" },
  { name: "AzaRemit",            slug: "azaremit",            domain: "azaremit.com" },
  { name: "Africa Tech Academy", slug: "africa-tech-academy", domain: "africatechacademy.com" },
];

const DEPT_CONFIGS: Record<string, string[]> = {
  "78-group":            ["Executive", "Engineering", "People & Admin", "Brand & Communications", "Strategy & Innovation", "Projects & Programs", "IT & Infrastructure"],
  "payaza":              ["Engineering", "Product", "Design", "Operations", "Customer Experience", "Finance", "Treasury", "Compliance & Legal", "People & Admin", "Sales & Business Development", "Brand & Marketing", "Projects & Programs", "QA", "DevOps & Infrastructure", "Data"],
  "bank78":              ["Engineering", "Product", "Design", "Operations", "Finance", "Compliance & Legal", "Sales & Business Development", "Brand & Marketing", "People & Admin"],
  "kore78":              ["Engineering", "Product", "Operations", "Finance", "QA", "Technical Support"],
  "blaaiz":              ["Engineering", "Product", "Design", "Operations", "Finance", "Compliance", "Sales & Business Development", "Brand & Marketing"],
  "rove10":              ["Product", "Sales & Business Development", "Compliance", "Brand & Marketing"],
  "rove-vv":             ["Treasury & Asset Management"],
  "shopaza":             ["Engineering", "Operations"],
  "eventporte":          ["Engineering", "Marketing"],
  "azaremit":            ["Operations", "Customer Experience"],
  "africa-tech-academy": ["Operations", "Marketing"],
};

const ROLE_CONFIGS = [
  { name: "Owner",     isSystem: true,  permissions: ["*"] },
  { name: "Executive", isSystem: false, permissions: ["*"] },
  { name: "VP",        isSystem: false, permissions: ["read:*", "write:*", "manage:team"] },
  { name: "Head",      isSystem: false, permissions: ["read:*", "write:*", "manage:team"] },
  { name: "Manager",   isSystem: false, permissions: ["read:*", "write:*"] },
  { name: "Member",    isSystem: true,  permissions: ["read:project", "write:task"] },
  { name: "Intern",    isSystem: false, permissions: ["read:project"] },
];

type M = { org: string; dept: string; role: string; title: string };
type P = { name: string; memberships: M[] };

const PEOPLE: P[] = [
  // ── 78 GROUP ──
  { name: "Seyi Ebenezer",     memberships: [{ org: "78-group", dept: "Executive",           role: "Executive", title: "Founder & CEO" }] },
  { name: "Philips Akinyele",  memberships: [{ org: "78-group", dept: "Engineering",          role: "Executive", title: "Group CTO" }] },
  { name: "Tochukwu Ekwonna", memberships: [{ org: "78-group", dept: "Executive",           role: "Executive", title: "CFO" }] },
  { name: "Tolulope Atomori",  memberships: [{ org: "78-group", dept: "People & Admin",       role: "Executive", title: "Group Chief People Officer" }] },
  { name: "Olivet Folarin",    memberships: [
    { org: "78-group", dept: "Engineering", role: "Executive", title: "Chief Engineering Officer, 78 Group" },
    { org: "kore78",   dept: "Engineering", role: "Executive", title: "Managing Director" },
  ]},
  { name: "Rob Green",         memberships: [{ org: "78-group", dept: "Engineering",          role: "VP",        title: "VP Technology & Architecture" }] },
  { name: "Titi Itelima",      memberships: [{ org: "78-group", dept: "Projects & Programs",  role: "VP",        title: "Group SVP, Projects" }] },
  { name: "Philip Daniel",     memberships: [{ org: "78-group", dept: "Strategy & Innovation",role: "VP",        title: "Senior VP, Growth & Expansion" }] },
  { name: "Fawaz Abaniwonda",  memberships: [{ org: "78-group", dept: "Strategy & Innovation",role: "Manager",   title: "Executive Advisor" }] },
  { name: "Peters Chikezie",   memberships: [{ org: "78-group", dept: "IT & Infrastructure",  role: "Head",      title: "Group Head, IT & Infrastructure Engineering" }] },
  { name: "Shola Asiru",       memberships: [{ org: "78-group", dept: "Brand & Communications",role:"Manager",   title: "Group Brand and Communications Manager" }] },
  { name: "Prosper Nutekpor",  memberships: [{ org: "78-group", dept: "Executive",            role: "Manager",   title: "Group Regional Manager" }] },
  { name: "Efemena Eriyamremu",memberships: [{ org: "78-group", dept: "Strategy & Innovation",role: "Manager",   title: "Strategy" }] },
  // 78 Financials email staff → 78 Group
  { name: "Oluwatosin Akinsanya-Ayodele", memberships: [{ org: "78-group", dept: "Executive",   role: "Head",   title: "Head of Compliance" }] },
  { name: "Emmanuel Owojori",  memberships: [{ org: "78-group", dept: "Engineering",          role: "Member",    title: "Software Engineer" }] },
  { name: "Emmanuel Bello",    memberships: [{ org: "78-group", dept: "Engineering",          role: "Member",    title: "Integration Engineer" }] },
  { name: "Adedeji Ayanlaja",  memberships: [{ org: "78-group", dept: "Engineering",          role: "Member",    title: "Integration Support" }] },
  { name: "Chibunkem Ojiaku",  memberships: [{ org: "78-group", dept: "Engineering",          role: "Member",    title: "QA Engineer" }] },

  // ── PAYAZA — Engineering ──
  { name: "Kehinde Omotoso",   memberships: [{ org: "payaza", dept: "Engineering", role: "Head",   title: "Head of Engineering" }] },
  { name: "Chinedu Ogu",       memberships: [{ org: "payaza", dept: "Engineering", role: "Manager",title: "Technical Team Lead" }] },
  { name: "Obinna Anyanwu",    memberships: [{ org: "payaza", dept: "Engineering", role: "Manager",title: "SFE & Lead, Developer Relations" }] },
  { name: "Paul Babalola",     memberships: [{ org: "payaza", dept: "Engineering", role: "Owner",  title: "Frontend Engineer" }] },
  { name: "Deborah Animashaun",memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Frontend Engineer" }] },
  { name: "Taoheed Ogundeyi",  memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Frontend Engineer" }] },
  { name: "Joyce Chapi",        memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Junior Frontend Engineer" }] },
  { name: "Mohammed Abubakar", memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Mobile Engineer" }] },
  { name: "Goodnews Ukaegbu",  memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Software Engineer" }] },
  { name: "Abisola Erinwusi",  memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Software Engineer" }] },
  { name: "Obinna Ekwealor",   memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Software Engineer" }] },
  { name: "Malachi Uko",       memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Junior Software Engineer" }] },
  { name: "Emmanuel Erinwusi", memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Junior Software Engineer" }] },
  { name: "Joba Salami",       memberships: [{ org: "payaza", dept: "Engineering", role: "Member", title: "Engineer" }] },
  // QA
  { name: "Oladapo Okeowo",    memberships: [{ org: "payaza", dept: "QA",          role: "Member", title: "QA Engineer" }] },
  { name: "Paul Oluwagbemiga", memberships: [{ org: "payaza", dept: "QA",          role: "Member", title: "QA Engineer" }] },
  // DevOps & Infra
  { name: "Samson Emeje",         memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "DevOps Engineer" }] },
  { name: "Ifeoma Chukwubueze",   memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "DevOps Engineer" }] },
  { name: "Dennis Otchere",       memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "DevOps Engineer" }] },
  { name: "Noah Adeboye",         memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "IT Support" }] },
  { name: "Rilwan Lawal",         memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "Senior Application Support" }] },
  { name: "Ayodele Adebayo",      memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "Application Support" }] },
  { name: "Aliyu Galadima",       memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "Cyber Defense" }] },
  { name: "Shalom Favour Bulus",  memberships: [{ org: "payaza", dept: "DevOps & Infrastructure", role: "Member", title: "Cyber Defense" }] },
  // Product
  { name: "Ope Disu",             memberships: [{ org: "payaza", dept: "Product", role: "Head",    title: "Head of Products" }] },
  { name: "Neche Ibekendu",       memberships: [{ org: "payaza", dept: "Product", role: "Head",    title: "Asst Director of Product Delivery; Country Manager" }] },
  { name: "Esther Afia",          memberships: [{ org: "payaza", dept: "Product", role: "Manager", title: "Product Manager" }] },
  { name: "Ketan Bhandari",       memberships: [{ org: "payaza", dept: "Product", role: "Manager", title: "Product Innovation Team Lead; Country Manager, UAE" }] },
  { name: "Bolaji Olanipekun",    memberships: [{ org: "payaza", dept: "Product", role: "Member",  title: "Product Experience Analyst" }] },
  { name: "Mary Jimoh",           memberships: [{ org: "payaza", dept: "Product", role: "Manager", title: "Research & Innovation Manager" }] },
  // Design
  { name: "Samuel Moses",         memberships: [{ org: "payaza", dept: "Design", role: "Member", title: "Product Designer" }] },
  { name: "Kachi Kalu",           memberships: [{ org: "payaza", dept: "Design", role: "Member", title: "Product Designer" }] },
  { name: "Opeyemi Ojo",          memberships: [{ org: "payaza", dept: "Design", role: "Member", title: "Product Designer" }] },
  { name: "Feranmi Alabede",      memberships: [{ org: "payaza", dept: "Design", role: "Member", title: "Product Designer" }] },
  // Operations
  { name: "Ayo Arowolo",          memberships: [{ org: "payaza", dept: "Operations", role: "Head",    title: "Head of Operations" }] },
  { name: "Victoria Ojo",         memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Operations Support" }] },
  { name: "Shola Dada",           memberships: [{ org: "payaza", dept: "Data",        role: "Member",  title: "Data Operations" }] },
  { name: "Taiwo Adeeko",         memberships: [{ org: "payaza", dept: "Operations", role: "VP",      title: "VP, Global Acquiring; Country Manager" }] },
  { name: "Adedamola Adegoke",    memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Global Acquiring" }] },
  { name: "Joy Odeniyi",          memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Onboarding" }] },
  { name: "Ella-Doreen Acheampong",memberships:[{ org: "payaza", dept: "Operations", role: "Member",  title: "Onboarding" }] },
  { name: "Elizabeth Adeotan",    memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Onboarding" }] },
  { name: "Nkechi Ibekwe",        memberships: [{ org: "payaza", dept: "Operations", role: "Manager", title: "Technical Account Manager" }] },
  { name: "Anwuli Daniel",        memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Technical Account Manager" }] },
  { name: "Emmanuel Gbedzo",      memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Technical Account Manager" }] },
  { name: "Daniel Fawumi",        memberships: [{ org: "payaza", dept: "Data",        role: "Member",  title: "Senior Data Analyst" }] },
  // Country managers
  { name: "Dele Faranpojo",       memberships: [{ org: "payaza", dept: "Operations", role: "Manager", title: "Country Manager, Canada & Latin America" }] },
  { name: "Vineeth Kombath",      memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "VP", title: "VP, Business Growth & Partnerships, Middle East & GCC" }] },
  { name: "Daiyaan Alam",         memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "VP", title: "VP, Expansion & Growth, Asia" }] },
  { name: "Elishilia Siwa",       memberships: [{ org: "payaza", dept: "Operations", role: "Manager", title: "Country Manager, Tanzania" }] },
  { name: "Frank Anwelle",        memberships: [{ org: "payaza", dept: "Operations", role: "Manager", title: "Country Manager, Liberia & Sierra Leone" }] },
  { name: "Eunice Idowu",         memberships: [{ org: "payaza", dept: "Operations", role: "Manager", title: "Acting Country Manager, DRC" }] },
  { name: "Nancy Nyarko",         memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Manager", title: "Compliance Lead, Ghana" }] },
  { name: "Mercy Osei-Bimpong",   memberships: [{ org: "payaza", dept: "Finance",    role: "Manager", title: "Finance Team Lead, Ghana" }] },
  { name: "Joselyne Katuutu",     memberships: [{ org: "payaza", dept: "Finance",    role: "Manager", title: "Finance Lead, Uganda" }] },
  { name: "Alvin Abaho",          memberships: [{ org: "payaza", dept: "Operations", role: "Member",  title: "Operations, Uganda" }] },
  // Customer Experience
  { name: "Joseph Akinbamire",    memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },
  { name: "Damilola Akindele",    memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },
  { name: "Rilwan Tairu",         memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },
  { name: "Catherine Mwova",      memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },
  { name: "Adeola Nwabueze",      memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },
  { name: "Muhammad Hasseb",      memberships: [{ org: "payaza", dept: "Customer Experience", role: "Member", title: "Support Officer" }] },
  // Finance
  { name: "Chukwuebuka Chikelue", memberships: [{ org: "payaza", dept: "Finance", role: "Head",    title: "Head of Finance" }] },
  { name: "Abdullahi Olaniyi",    memberships: [{ org: "payaza", dept: "Finance", role: "Manager", title: "Financial Reporting Team Lead" }] },
  { name: "Oluwapelumi Agunlejika",memberships:[{ org: "payaza", dept: "Finance", role: "Member",  title: "Financial Reporting" }] },
  { name: "Mayowa Adesina",       memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Financial Reporting" }] },
  { name: "Folakemi Olayinka-Adefemi", memberships: [{ org: "payaza", dept: "Finance", role: "Manager", title: "Reconciliation & Settlement Team Lead" }] },
  { name: "Quadri Toyyib",        memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Reconciliation & Settlement" }] },
  { name: "Christiana Aderibigbe",memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Reconciliation & Settlement" }] },
  { name: "Adebimpe Apata",       memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Reconciliation & Settlement" }] },
  { name: "Bamidele Oba",         memberships: [{ org: "payaza", dept: "Finance", role: "Manager", title: "Disputes Team Lead" }] },
  { name: "Peace Emmanuel",       memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Disputes" }] },
  { name: "Homachi Fortune",      memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Disputes" }] },
  { name: "Blessing Abakpa",      memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Finance Operations" }] },
  { name: "Selorm Adadevoh",      memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Finance Operations" }] },
  { name: "Favour Uwague",        memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Finance Analyst" }] },
  { name: "Ifeoluwa Oyeleke",     memberships: [
    { org: "payaza",  dept: "Treasury",                role: "Head",      title: "Head of Treasury" },
    { org: "rove-vv", dept: "Treasury & Asset Management", role: "Executive", title: "Managing Director" },
  ]},
  { name: "Alexander Alex-Alozie",memberships: [{ org: "payaza", dept: "Treasury", role: "Member",  title: "Treasury" }] },
  { name: "Nifemi Ayorinde",      memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Commercial Strategy" }] },
  { name: "Oghenemine Shaye",     memberships: [{ org: "payaza", dept: "Finance", role: "Member",  title: "Commercial Strategy" }] },
  { name: "Fisayo Olabisi",       memberships: [{ org: "payaza", dept: "Finance", role: "Manager", title: "Internal Audit Manager, Finance & Technology" }] },
  // Compliance & Legal
  { name: "Segun Ogunsanya",      memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Head",    title: "Head of Compliance" }] },
  { name: "Saadat Aro-Lambo",     memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Compliance" }] },
  { name: "Faith Mulonzi",        memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Compliance" }] },
  { name: "Adaeze Nwayo",         memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Compliance" }] },
  { name: "Ayodeji Olusa",        memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Compliance" }] },
  { name: "Stellah Namunapa",     memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Compliance" }] },
  { name: "Oluwabamise Soile",    memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Manager", title: "Governance & Risk Lead" }] },
  { name: "Ellis Oseghale",       memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Manager", title: "Fraud Manager" }] },
  { name: "Ayokunle Olowogboyega",memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Head",    title: "Head of Legal" }] },
  { name: "Seyi Peters",          memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Legal" }] },
  { name: "Bukola Adesokan",      memberships: [{ org: "payaza", dept: "Compliance & Legal", role: "Member",  title: "Legal" }] },
  // People & Admin
  { name: "Ayokunle Anifowose",   memberships: [{ org: "payaza", dept: "People & Admin", role: "Manager", title: "People Operations Manager" }] },
  { name: "Grace Afolayan",       memberships: [{ org: "payaza", dept: "People & Admin", role: "Member",  title: "People Operations Associate" }] },
  { name: "Joanna Bankole",       memberships: [{ org: "payaza", dept: "People & Admin", role: "Member",  title: "People, Performance & Learning" }] },
  { name: "Adeola Jegede",        memberships: [{ org: "payaza", dept: "People & Admin", role: "Member",  title: "People, Performance & Learning" }] },
  { name: "Janet Ubeke",          memberships: [{ org: "payaza", dept: "People & Admin", role: "Head",    title: "Head of Admin" }] },
  { name: "Jeri Bankole",         memberships: [{ org: "payaza", dept: "People & Admin", role: "Member",  title: "Executive Assistant" }] },
  { name: "Oluwabukola Amoo",     memberships: [{ org: "payaza", dept: "People & Admin", role: "Member",  title: "CTO Technical Assistant" }] },
  // Projects
  { name: "Laughter Olagunju",    memberships: [{ org: "payaza", dept: "Projects & Programs", role: "Manager", title: "Project Manager" }] },
  { name: "Eve Chukwuma",         memberships: [{ org: "payaza", dept: "Projects & Programs", role: "Manager", title: "Program Manager" }] },
  // Sales & BD
  { name: "Perkins Ogedengbe",    memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "VP",      title: "VP of Sales" }] },
  { name: "Frank Xavier",         memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Manager", title: "Sales Lead" }] },
  { name: "Mfonabasi Omagbemi",   memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Manager", title: "Senior Manager, Sales & Partnerships, East Africa" }] },
  { name: "Joshua Vincent",       memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Member",  title: "Senior BDM" }] },
  { name: "Ian Mwangi",           memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Member",  title: "Senior BDM" }] },
  { name: "Vincent Gitonga",      memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Member",  title: "Senior BDM, East Africa" }] },
  { name: "Derrick Asigbey",      memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Member",  title: "Business Development" }] },
  { name: "Ugochukwu Nwankiti",   memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Member",  title: "Business Development" }] },
  // Brand & Marketing
  { name: "Setemi Ayodele-Oni",   memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Manager", title: "Growth and Marketing Manager" }] },
  { name: "Oluwatumininu Dada",   memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Product Marketing Manager" }] },
  { name: "Oluwaseun Lawal",      memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Product Marketing Manager" }] },
  { name: "Victoria Oloruntoba",  memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Branding & Communications" }] },
  { name: "Nicholas Opintan",     memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Social Media" }] },
  { name: "Victory Utiome",       memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Senior Graphic Designer" }] },
  { name: "Charles Smatt",        memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Graphic Designer" }] },
  { name: "Daniel Akinbiola",     memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Junior Graphic Designer" }] },
  { name: "Emmanuel Sama",        memberships: [{ org: "payaza", dept: "Brand & Marketing", role: "Member",  title: "Junior Graphic Designer" }] },
  { name: "Oghenetega Odiavbara", memberships: [{ org: "payaza", dept: "Operations",        role: "Member",  title: "Payaza Give" }] },
  { name: "John Akinola",         memberships: [{ org: "payaza", dept: "Operations",        role: "Member",  title: "Payaza Give" }] },
  // Interns
  { name: "Gerald Ikem",          memberships: [{ org: "payaza", dept: "Engineering",          role: "Intern", title: "Software Engineering Intern" }] },
  { name: "Ifeanyichukwu Ugwuoke",memberships: [{ org: "payaza", dept: "Engineering",          role: "Intern", title: "Engineering Intern" }] },
  { name: "Ebenezer Ogundimu",    memberships: [{ org: "payaza", dept: "DevOps & Infrastructure",role:"Intern", title: "DevOps Intern" }] },
  { name: "Shedrach Elutilo",     memberships: [{ org: "payaza", dept: "DevOps & Infrastructure",role:"Intern", title: "Cyber Security Intern" }] },
  { name: "Alexander Nmorka",     memberships: [{ org: "payaza", dept: "Data",                 role: "Intern", title: "Data Analysis Intern" }] },
  { name: "Adetilewa Jaiyesimi",  memberships: [{ org: "payaza", dept: "Data",                 role: "Intern", title: "Data Analysis Intern" }] },
  { name: "Somtochukwu Oly-Alawuba",memberships:[{ org: "payaza", dept: "Data",               role: "Intern", title: "Data Research Intern" }] },
  { name: "Abraham Onuh",         memberships: [{ org: "payaza", dept: "Compliance & Legal",   role: "Intern", title: "GRC & Data Protection Intern" }] },
  { name: "Kabir Olayiwola",      memberships: [{ org: "payaza", dept: "Finance",              role: "Intern", title: "Disputes Intern" }] },
  { name: "Olawale Ilesanmi",     memberships: [{ org: "payaza", dept: "Finance",              role: "Intern", title: "Finance Operations Intern" }] },
  { name: "Chinomso Ugwuoke",     memberships: [{ org: "payaza", dept: "Operations",           role: "Intern", title: "Operations Intern" }] },
  { name: "Amina Abdulkadir",     memberships: [{ org: "payaza", dept: "Compliance & Legal",   role: "Intern", title: "Legal Intern" }] },
  { name: "Tamara Agama",         memberships: [{ org: "payaza", dept: "Compliance & Legal",   role: "Intern", title: "Legal Intern" }] },
  { name: "Aisha Williams",       memberships: [{ org: "payaza", dept: "People & Admin",       role: "Intern", title: "Performance Management Intern" }] },
  { name: "Gbemiga Adeboye",      memberships: [{ org: "payaza", dept: "Sales & Business Development", role: "Intern", title: "Business Development Intern" }] },
  { name: "Morayo Fadahunsi",     memberships: [{ org: "payaza", dept: "Operations",           role: "Intern", title: "Intern" }] },

  // ── BANK78 ──
  { name: "Matthew Idowu",        memberships: [{ org: "bank78", dept: "Engineering",              role: "Head",      title: "Head of Engineering" }] },
  { name: "Oghenemaro Afenogho",  memberships: [{ org: "bank78", dept: "Engineering",              role: "Manager",   title: "Technical Team Lead, Mobile Engineer" }] },
  { name: "Shai Sunnuma",         memberships: [{ org: "bank78", dept: "Engineering",              role: "Manager",   title: "Technical Team Lead" }] },
  { name: "Michael Nwanna",       memberships: [{ org: "bank78", dept: "Engineering",              role: "Member",    title: "Staff Engineer" }] },
  { name: "Oluwaseun Salako",     memberships: [{ org: "bank78", dept: "Engineering",              role: "Member",    title: "Mobile Engineer" }] },
  { name: "Oreofe Ojomo",         memberships: [{ org: "bank78", dept: "Engineering",              role: "Member",    title: "Mobile Engineer" }] },
  { name: "Ayebawatari Kien-Olali",memberships:[{ org: "bank78", dept: "Engineering",              role: "Member",    title: "Software Engineer" }] },
  { name: "Favour Iheacho",       memberships: [{ org: "bank78", dept: "Engineering",              role: "Member",    title: "Junior Software Engineer" }] },
  { name: "Mukhtar Akolawole",    memberships: [{ org: "bank78", dept: "Product",                  role: "Manager",   title: "Product Manager" }] },
  { name: "Alice Akerele",        memberships: [{ org: "bank78", dept: "Product",                  role: "Member",    title: "Associate Product Manager" }] },
  { name: "Imoleayo Adebayo",     memberships: [{ org: "bank78", dept: "Design",                   role: "Member",    title: "Product Designer" }] },
  { name: "Ijeoma Odiaka",        memberships: [{ org: "bank78", dept: "Design",                   role: "Member",    title: "Product Designer" }] },
  { name: "Morolake Odegbaro",    memberships: [{ org: "bank78", dept: "Operations",               role: "Head",      title: "Head of Operations" }] },
  { name: "Chilaka Anozie",       memberships: [{ org: "bank78", dept: "Operations",               role: "Member",    title: "Onboarding" }] },
  { name: "Nnamdi Akosa",         memberships: [{ org: "bank78", dept: "Finance",                  role: "Manager",   title: "Finance Team Lead" }] },
  { name: "Ibukun Iretolu",       memberships: [{ org: "bank78", dept: "Finance",                  role: "Member",    title: "Finance" }] },
  { name: "Temitope Abimbola",    memberships: [{ org: "bank78", dept: "Finance",                  role: "Member",    title: "Reconciliation" }] },
  { name: "Damilola Adeniyan",    memberships: [{ org: "bank78", dept: "Compliance & Legal",       role: "Member",    title: "Compliance" }] },
  { name: "Mercy Fredrick",       memberships: [{ org: "bank78", dept: "Compliance & Legal",       role: "Member",    title: "Compliance" }] },
  { name: "Charles Chindah",      memberships: [{ org: "bank78", dept: "Compliance & Legal",       role: "Member",    title: "Fraud" }] },
  { name: "Chiamaka Okereh",      memberships: [{ org: "bank78", dept: "Compliance & Legal",       role: "Member",    title: "Legal" }] },
  { name: "Jesuloluwa Adebanjo",  memberships: [{ org: "bank78", dept: "Compliance & Legal",       role: "Member",    title: "Legal" }] },
  { name: "Eberechukwu Dike",     memberships: [{ org: "bank78", dept: "Sales & Business Development", role: "Executive", title: "Executive Director, Sales" }] },
  { name: "Matthew Bonuola-Soton",memberships: [{ org: "bank78", dept: "Sales & Business Development", role: "Member",    title: "Senior BDM" }] },
  { name: "Omorinsola Ayoola",    memberships: [{ org: "bank78", dept: "Sales & Business Development", role: "Member",    title: "BDM" }] },
  { name: "Haruna Galadima",      memberships: [{ org: "bank78", dept: "Sales & Business Development", role: "Member",    title: "Business Development" }] },
  { name: "Vivian Uadiale",       memberships: [{ org: "bank78", dept: "Sales & Business Development", role: "Member",    title: "Business Development" }] },
  { name: "Imoleayo Adio",        memberships: [{ org: "bank78", dept: "Brand & Marketing",        role: "Member",    title: "Performance Marketing" }] },
  { name: "God'smercy Afolabi",   memberships: [{ org: "bank78", dept: "Brand & Marketing",        role: "Member",    title: "Social Media" }] },
  { name: "Oluwatobi Fowowe",     memberships: [{ org: "bank78", dept: "Brand & Marketing",        role: "Member",    title: "Senior Graphic Designer" }] },
  { name: "Anuoluwa Opapeju",     memberships: [{ org: "bank78", dept: "People & Admin",           role: "Member",    title: "People Operations Analyst" }] },
  { name: "Folashade Egbowon",    memberships: [{ org: "bank78", dept: "People & Admin",           role: "Member",    title: "Executive Assistant" }] },
  { name: "Esther Onyenweife",    memberships: [{ org: "bank78", dept: "Operations",               role: "Intern",    title: "Operations Intern" }] },
  { name: "Joseph Oigbochie",     memberships: [{ org: "bank78", dept: "Engineering",              role: "Intern",    title: "QA Intern" }] },

  // ── KORE78 ──
  { name: "Sabur Ahmed",          memberships: [{ org: "kore78", dept: "Engineering",    role: "Manager", title: "Technical Team Lead" }] },
  { name: "Kenneth Oyahebholo",   memberships: [{ org: "kore78", dept: "Engineering",    role: "Member",  title: "Senior Engineer" }] },
  { name: "Oyindamola Bakare",    memberships: [{ org: "kore78", dept: "Engineering",    role: "Member",  title: "Senior Frontend Engineer" }] },
  { name: "Obinna Agubuche",      memberships: [{ org: "kore78", dept: "QA",             role: "Member",  title: "QA Engineer" }] },
  { name: "Juwon Ademuyiwa",      memberships: [{ org: "kore78", dept: "QA",             role: "Member",  title: "QA Engineer" }] },
  { name: "Mayowa Ekundayo",      memberships: [{ org: "kore78", dept: "QA",             role: "Member",  title: "QA Engineer" }] },
  { name: "Onyedikachi Nwabugwu", memberships: [{ org: "kore78", dept: "Product",        role: "Manager", title: "Senior Product Manager" }] },
  { name: "Ayanfeoluwa Agbede",   memberships: [{ org: "kore78", dept: "Product",        role: "Member",  title: "Product Manager" }] },
  { name: "Adesewa Ogunsanya",    memberships: [{ org: "kore78", dept: "Product",        role: "Member",  title: "Associate Product Manager" }] },
  { name: "Seyi Oyelami",         memberships: [{ org: "kore78", dept: "Operations",     role: "Manager", title: "Acquiring Manager" }] },
  { name: "Omowumi Abiodun",      memberships: [{ org: "kore78", dept: "Operations",     role: "Member",  title: "Project Coordinator" }] },
  { name: "Isaiah Timothy",       memberships: [{ org: "kore78", dept: "Finance",        role: "Member",  title: "Finance" }] },
  { name: "Mkpouto Inyang",       memberships: [{ org: "kore78", dept: "Operations",     role: "Member",  title: "Data" }] },
  { name: "John Omodion",         memberships: [{ org: "kore78", dept: "Technical Support", role: "Member", title: "Technical Support" }] },
  { name: "Oluwafunto Fayomi",    memberships: [{ org: "kore78", dept: "Technical Support", role: "Member", title: "Technical Support" }] },

  // ── BLAAIZ ──
  { name: "Ifelade Ayodele",      memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Executive", title: "CEO & Co-founder" }] },
  { name: "Oluwatobi Ishola",     memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Manager",   title: "Technical Team Lead" }] },
  { name: "Mohammed Yayah",       memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Senior Engineer" }] },
  { name: "William Emelifonwu",   memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Software Engineer" }] },
  { name: "Ifechukwu Amaeze",     memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Frontend Engineer" }] },
  { name: "Femi Kolade",          memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Mobile Engineer" }] },
  { name: "Gbenga",               memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Engineer" }] },
  { name: "Cynthia Emerenini",    memberships: [{ org: "blaaiz", dept: "Engineering",              role: "Member",    title: "Engineer" }] },
  { name: "Farida Abubakar",      memberships: [{ org: "blaaiz", dept: "Operations",               role: "Member",    title: "Operations & CX" }] },
  { name: "Oladokun Kessmomoh",   memberships: [{ org: "blaaiz", dept: "Operations",               role: "Member",    title: "Operations & CX" }] },
  { name: "Onome Agaje",          memberships: [{ org: "blaaiz", dept: "Operations",               role: "Member",    title: "Operations & CX" }] },
  { name: "Kehinde Adegite",      memberships: [{ org: "blaaiz", dept: "Operations",               role: "Member",    title: "Operations & CX" }] },
  { name: "Olamide Ahmed",        memberships: [{ org: "blaaiz", dept: "Finance",                  role: "Head",      title: "Head of Treasury & Commercial Strategy" }] },
  { name: "Motunrayo Olorunfemi", memberships: [{ org: "blaaiz", dept: "Finance",                  role: "Manager",   title: "Finance Lead" }] },
  { name: "Opeyemi Oguntade",     memberships: [{ org: "blaaiz", dept: "Finance",                  role: "Manager",   title: "Financial Reporting Lead" }] },
  { name: "Precious Olukoya",     memberships: [{ org: "blaaiz", dept: "Finance",                  role: "Member",    title: "Finance" }] },
  { name: "Esther Adedunye",      memberships: [{ org: "blaaiz", dept: "Finance",                  role: "Member",    title: "Finance" }] },
  { name: "Ibukun Ogunwemimo",    memberships: [{ org: "blaaiz", dept: "Compliance",               role: "Manager",   title: "Compliance Team Lead" }] },
  { name: "Adedeji Benson",       memberships: [{ org: "blaaiz", dept: "Compliance",               role: "Member",    title: "Compliance" }] },
  { name: "Oluwaseyifunmi Shobayo",memberships:[{ org: "blaaiz", dept: "Compliance",               role: "Member",    title: "Transaction Monitoring & Fraud" }] },
  { name: "Thelma George",        memberships: [{ org: "blaaiz", dept: "Product",                  role: "Manager",   title: "Product Manager" }] },
  { name: "Onyemowo Onu",         memberships: [{ org: "blaaiz", dept: "Design",                   role: "Member",    title: "Product Designer" }] },
  { name: "Eseoghene",            memberships: [{ org: "blaaiz", dept: "Sales & Business Development", role: "VP",    title: "VP, Sales" }] },
  { name: "Folasade Opaleye",     memberships: [{ org: "blaaiz", dept: "Sales & Business Development", role: "Member", title: "Senior BDM" }] },
  { name: "Jide Adesugba",        memberships: [{ org: "blaaiz", dept: "Sales & Business Development", role: "Member", title: "Business Development" }] },
  { name: "Michelle Ogbonnia",    memberships: [{ org: "blaaiz", dept: "Sales & Business Development", role: "Member", title: "Business Development" }] },
  { name: "Paul Nwosu",           memberships: [{ org: "blaaiz", dept: "Brand & Marketing",        role: "Member",    title: "Performance Marketing" }] },
  { name: "Oiza Ukana",           memberships: [{ org: "blaaiz", dept: "Brand & Marketing",        role: "Member",    title: "Social Media" }] },
  { name: "Olatunbosun Bello",    memberships: [{ org: "blaaiz", dept: "Brand & Marketing",        role: "Member",    title: "Graphic Designer" }] },
  { name: "Chinonso Nwafor",      memberships: [{ org: "blaaiz", dept: "Brand & Marketing",        role: "Member",    title: "Graphic Designer" }] },
  { name: "Toyosi Alade",         memberships: [{ org: "blaaiz", dept: "Operations",               role: "Member",    title: "Technical Assistant to CEO" }] },
  { name: "Zuriel Euba",          memberships: [{ org: "blaaiz", dept: "Brand & Marketing",        role: "Intern",    title: "Product Marketing Intern" }] },

  // ── ROVE10 ──
  { name: "Donaldson Okoye",      memberships: [{ org: "rove10", dept: "Product",                  role: "Manager", title: "Product Manager" }] },
  { name: "Ogonna Okafor",        memberships: [{ org: "rove10", dept: "Sales & Business Development", role: "Member", title: "Business Development" }] },
  { name: "Odunayo Omolewu",      memberships: [{ org: "rove10", dept: "Compliance",               role: "Manager", title: "Compliance Manager" }] },
  { name: "John Banji",           memberships: [{ org: "rove10", dept: "Brand & Marketing",        role: "Manager", title: "Marketing & Communications Manager" }] },
  { name: "Rebecca Owolabi",      memberships: [{ org: "rove10", dept: "Compliance",               role: "Intern",  title: "Compliance Intern" }] },

  // ── SHOPAZA ──
  { name: "Victor Blavo",         memberships: [{ org: "shopaza", dept: "Operations", role: "Executive", title: "General Manager, Africa" }] },
  { name: "Ayomide Oloyede",      memberships: [{ org: "shopaza", dept: "Engineering",role: "Head",      title: "Head of Engineering" }] },

  // ── EVENTPORTE ──
  { name: "Micheal Balogun",      memberships: [{ org: "eventporte", dept: "Engineering", role: "Manager", title: "Engineering Manager" }] },
  { name: "Racheal Adedokun",     memberships: [{ org: "eventporte", dept: "Marketing",   role: "Member",  title: "Sales" }] },
  { name: "Jeremiah Peter",       memberships: [{ org: "eventporte", dept: "Marketing",   role: "Member",  title: "Product Marketing" }] },

  // ── AZAREMIT ──
  { name: "Deborah Otabor",       memberships: [{ org: "azaremit", dept: "Customer Experience", role: "Member", title: "Customer Experience" }] },

  // ── AFRICA TECH ACADEMY ──
  { name: "Dolapo Oyediran",      memberships: [{ org: "africa-tech-academy", dept: "Marketing", role: "Member", title: "Social Media & Content" }] },
];

async function main() {
  // 1. Create orgs
  const orgMap: Record<string, string> = {};
  for (const o of ORG_CONFIGS) {
    const org = await prisma.organization.upsert({
      where: { slug: o.slug },
      update: {},
      create: { name: o.name, slug: o.slug, locale: "en", status: "ACTIVE" },
    });
    orgMap[o.slug] = org.id;
  }

  // 2. Create departments
  const deptMap: Record<string, string> = {}; // "orgSlug|deptName" → id
  for (const [orgSlug, depts] of Object.entries(DEPT_CONFIGS)) {
    const orgId = orgMap[orgSlug];
    for (const deptName of depts) {
      const code = deptName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
      const dept = await prisma.department.upsert({
        where: { organizationId_code: { organizationId: orgId, code } },
        update: {},
        create: { organizationId: orgId, name: deptName, code, scope: "GLOBAL" },
      });
      deptMap[`${orgSlug}|${deptName}`] = dept.id;
    }
  }

  // 3. Create roles
  const roleMap: Record<string, string> = {}; // "orgSlug|roleName" → id
  for (const orgSlug of ORG_CONFIGS.map(o => o.slug)) {
    const orgId = orgMap[orgSlug];
    for (const r of ROLE_CONFIGS) {
      const role = await prisma.orgRole.upsert({
        where: { organizationId_name: { organizationId: orgId, name: r.name } },
        update: {},
        create: { organizationId: orgId, name: r.name, isSystem: r.isSystem, permissions: r.permissions },
      });
      roleMap[`${orgSlug}|${r.name}`] = role.id;
    }
  }

  // 4. Create users + memberships
  for (const person of PEOPLE) {
    // Determine email from first org membership domain
    const firstOrgSlug = person.memberships[0].org;
    const orgConf = ORG_CONFIGS.find(o => o.slug === firstOrgSlug)!;
    const email = nameToEmail(person.name, orgConf.domain);

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name: person.name, locale: "en" },
    });

    for (const m of person.memberships) {
      const orgId  = orgMap[m.org];
      const deptId = deptMap[`${m.org}|${m.dept}`];
      const roleId = roleMap[`${m.org}|${m.role}`];
      if (!orgId || !deptId || !roleId) {
        console.warn(`⚠ Missing ref for ${person.name} → ${m.org} / ${m.dept} / ${m.role}`);
        continue;
      }
      await prisma.organizationMember.upsert({
        where: { organizationId_userId: { organizationId: orgId, userId: user.id } },
        update: {},
        create: { organizationId: orgId, userId: user.id, roleId, departmentId: deptId, positionTitle: m.title, status: "ACTIVE" },
      });
    }
  }

  console.log(`✅ Seed complete — ${PEOPLE.length} people across ${ORG_CONFIGS.length} orgs`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
