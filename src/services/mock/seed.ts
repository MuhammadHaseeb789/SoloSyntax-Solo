import type { MilestoneKey, MilestoneStatus, Project, User } from '@/types'
import { MILESTONES } from '@/lib/domain/constants'

export const DEMO_PASSWORD = 'Demo@1234' // mock mode only - Day 2 uses Supabase Auth

export const USERS: User[] = [
  { id: 'u-coord', name: 'Dr. Sana Malik', email: 'coordinator@lgu.edu.pk', role: 'coordinator', department: 'Department of Computer Science' },
  { id: 'u-sup1', name: 'Dr. Ahmed Raza', email: 'supervisor@lgu.edu.pk', role: 'supervisor', department: 'Department of Computer Science' },
  { id: 'u-sup2', name: 'Ms. Hira Nadeem', email: 'supervisor2@lgu.edu.pk', role: 'supervisor', department: 'Department of Computer Science' },
  { id: 'u-sup3', name: 'Mr. Usman Tariq', email: 'supervisor3@lgu.edu.pk', role: 'supervisor', department: 'Department of Computer Science' },
  { id: 'u-grp1', name: 'Group 01 - Team Alpha', email: 'student@lgu.edu.pk', role: 'student', department: 'BS Computer Science', projectId: 'p1' },
  { id: 'u-grp2', name: 'Group 02 - AgroBots', email: 'student2@lgu.edu.pk', role: 'student', department: 'BS Computer Science', projectId: 'p2' },
]

const day = 86_400_000
const rel = (d: number) => new Date(Date.now() + d * day).toISOString()

/** Deterministic PRNG so every demo shows the same numbers. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DUE_OFFSETS = [-95, -55, -6, 24, 62]

function ms(statuses: MilestoneStatus[], revisions: Partial<Record<MilestoneKey, number>> = {}, shift = 0) {
  return MILESTONES.map((m, i) => ({
    key: m.key,
    status: statuses[i] ?? 'locked',
    dueDate: rel(DUE_OFFSETS[i]! + shift),
    revisions: revisions[m.key] ?? 0,
  }))
}

const S = (n: string, r: string) => ({ name: n, rollNo: r })

export function seedProjects(): Project[] {
  const base = { program: 'BS Computer Science', batch: 'Fall 2022', updatedAt: rel(-1) }
  return [
    { ...base, id: 'p1', code: 'FYP-26-01', title: 'Greenhouse Digital Twin for Crop Growth', groupName: 'Group 01 - Team Alpha', domain: 'IoT / AI', members: [S('Ali Hassan', 'F22-BSCS-014'), S('Zainab Iqbal', 'F22-BSCS-031'), S('Hamza Sheikh', 'F22-BSCS-047')], supervisorId: 'u-sup1', supervisorName: 'Dr. Ahmed Raza', milestones: ms(['verified', 'verified', 'revision_requested'], { implementation: 1 }) },
    { ...base, id: 'p2', code: 'FYP-26-02', title: 'Vision-Guided Weed Spraying Robot', groupName: 'Group 02 - AgroBots', domain: 'Robotics / CV', members: [S('Bilal Ahmed', 'F22-BSCS-008'), S('Maryam Noor', 'F22-BSCS-022'), S('Saad Khalid', 'F22-BSCS-039')], supervisorId: 'u-sup1', supervisorName: 'Dr. Ahmed Raza', milestones: ms(['verified', 'verified', 'submitted']) },
    { ...base, id: 'p3', code: 'FYP-26-03', title: 'IoT Smart Parking for Campus', groupName: 'Group 03 - ParkSense', domain: 'IoT', members: [S('Usama Javed', 'F22-BSCS-011'), S('Areeba Fatima', 'F22-BSCS-026'), S('Hassan Ali', 'F22-BSCS-052')], supervisorId: 'u-sup1', supervisorName: 'Dr. Ahmed Raza', milestones: ms(['verified', 'under_review'], {}, 3) },
    { ...base, id: 'p4', code: 'FYP-26-04', title: 'Urdu Speech-to-Text for Clinics', groupName: 'Group 04 - VoiceCare', domain: 'NLP', members: [S('Fatima Zahra', 'F22-BSCS-003'), S('Ahmad Raza', 'F22-BSCS-017'), S('Noor ul Ain', 'F22-BSCS-044')], supervisorId: 'u-sup2', supervisorName: 'Ms. Hira Nadeem', milestones: ms(['verified', 'verified', 'verified', 'verified', 'submitted'], {}, -20) },
    { ...base, id: 'p5', code: 'FYP-26-05', title: 'Blockchain Degree Verification', groupName: 'Group 05 - ChainCert', domain: 'Blockchain', members: [S('Hamid Butt', 'F22-BSCS-019'), S('Sara Khan', 'F22-BSCS-028'), S('Taha Mir', 'F22-BSCS-050')], supervisorId: 'u-sup2', supervisorName: 'Ms. Hira Nadeem', milestones: ms(['verified', 'verified', 'verified', 'verified', 'verified'], { design: 1 }, -70) },
    { ...base, id: 'p6', code: 'FYP-26-06', title: 'Smart Energy Meter Analytics', groupName: 'Group 06 - VoltWise', domain: 'Energy / Data', members: [S('Rehan Aslam', 'F22-BSCS-005'), S('Iqra Shahid', 'F22-BSCS-034')], supervisorId: 'u-sup3', supervisorName: 'Mr. Usman Tariq', milestones: ms(['open'], {}, 100) },
    { ...base, id: 'p7', code: 'FYP-26-07', title: 'Fabric Defect Detection with Deep Learning', groupName: 'Group 07 - LoomEye', domain: 'Computer Vision', members: [S('Awais Akram', 'F22-BSCS-010'), S('Hafsa Tariq', 'F22-BSCS-023'), S('Danish Ali', 'F22-BSCS-041')], supervisorId: 'u-sup3', supervisorName: 'Mr. Usman Tariq', milestones: ms(['verified', 'open'], {}, 8) },
    { ...base, id: 'p8', code: 'FYP-26-08', title: 'Telemedicine Triage Chatbot', groupName: 'Group 08 - CareBot', domain: 'AI / Health', members: [S('Mehwish Anwar', 'F22-BSCS-015'), S('Umer Farooq', 'F22-BSCS-036'), S('Kashif Nawaz', 'F22-BSCS-049')], supervisorId: 'u-sup2', supervisorName: 'Ms. Hira Nadeem', milestones: ms(['submitted'], {}, 92) },
  ]
}

export const SAMPLE_NOTES: Record<MilestoneKey, string> = {
  proposal: 'Proposal with problem statement, literature review (18 sources), objectives and Gantt chart.',
  design: 'SRS v1.2 and SDS with architecture, ERD, sequence diagrams and sustainability constraints.',
  implementation: 'Working build of core modules, source repository link and demo video.',
  testing: 'Test plan, 64 test cases, results tables and limitations analysis.',
  final: 'Final report, poster, presentation slides and signed plagiarism report.',
}
