// Original fictional examples. The linked university handbooks are design references.
const mit = 'https://capd.mit.edu/resources/sample-resumes/';
const cv = 'https://cdn.uconnectlabs.com/wp-content/uploads/sites/123/2021/07/Sample-CVs-from-MIT-Career-Handbook.pdf';
const projects = 'https://cdn.uconnectlabs.com/wp-content/uploads/sites/123/2025/05/UG-Resume-with-Projects-1.pdf';
export const careerGallery = [
 ['first', 'First application', 'student', 'classic', mit, {education:'Diploma in Business · expected 2027',skills:'Spreadsheet formulas, presentation design',achievements:'Peer mentor for first-year students'}],
 ['maker', 'Projects • no employment', 'student', 'editorial', mit, {education:'BSc Computer Science · expected 2027',projects:'Study Planner — Built a calendar that rearranges study sessions around exam dates.',skills:'JavaScript, SQLite'}],
 ['work', 'Employment • no projects', 'experienced', 'classic', mit, {experience:'Operations assistant · 2023–2025\nReconciled deliveries against purchase orders and trained new starters.',education:'Diploma in Operations',skills:'Stock reconciliation, supplier communication'}],
 ['hybrid', 'Employment and projects', 'experienced', 'compact', projects, {experience:'Engineering intern · Summer 2025\nMaintained integration tests for a scheduling service.',projects:'Transit viewer — Mapped arrival estimates from open data.',education:'BEng Software Engineering',skills:'Python, testing, mapping'}],
 ['change', 'Career transition', 'experienced', 'editorial', mit, {summary:'Customer support specialist transitioning into service design.',experience:'Documented recurring customer problems and revised the onboarding guide.',projects:'Mapped a library sign-up journey and prototyped a simpler form.',skills:'Interviewing, prototyping'}],
 ['research', 'Academic CV', 'student', 'compact', cv, {education:'MSc Ecology · expected 2027',projects:'Thesis — Compared pollinator observations across urban gardens.',experience:'Teaching assistant · introductory ecology lab',achievements:'Poster presentation · Student Research Forum',skills:'Field sampling, R'}]
].map(([id,title,background,template,source,sections])=>({id,title,background,template,source,sections}));
