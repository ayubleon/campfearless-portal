// DEMO ONLY. The made-up campers, payments and facilitators the portal shows when it runs without Supabase (the demo, and the tests). Nothing here
// runs in the live portal: lib/records.ts calls buildSampleRecords() only when there is no database, so real screens can never show these people.
// It covers every state a screen can be in (see docs/design-rules.md, "Sample data shows every state").
import type { CampId } from "@/lib/camp-data"
import { allCampuses, invitedCampus } from "@/lib/campuses"
import { currentEditionIds } from "@/lib/editions"
import { codeConcerns } from "@/lib/mpesa-code"
import type { Camper, CamperStatus, Channel, Facilitator, Gender, Payment, PaymentStatus } from "@/lib/records"

export function buildSampleRecords() {
  const [openEdition] = currentEditionIds
  const at = (month: number, day: number, hour: number, minute: number) => new Date(2026, month - 1, day, hour, minute)

  const phoneAt = (seed: number) => `07${String(10000000 + seed * 7919).slice(0, 8)}`
  const contactFor = (camp: CampId, lastName: string, seed: number) => ({
    firstName: ["Grace", "Peter", "Mercy", "Samuel", "Rose", "Lucy", "David", "Fatuma"][seed % 8],
    lastName,
    phone: phoneAt(seed + 500),
    relationship: camp === "MYF" ? "Parent" : ["Sibling", "Parent", "Friend"][seed % 3],
  })

  // Payments of the open edition. One code can cover a whole family.
  const openPayments: Payment[] = (
    [
      { id: "p1", code: "UIN255RQWF", amountOnSms: null, status: "pending" },
      { id: "p2", code: "QJK4H7XW2P", amountOnSms: 900, status: "pending" },
      { id: "p3", code: "RTP9X2LM4A", amountOnSms: 1800, status: "flagged" },
      { id: "p4", code: "BNM6C1VX8D", amountOnSms: 3000, status: "verified" },
      { id: "p5", code: "KLM3N8QZ7B", amountOnSms: 1000, status: "pending" },
      { id: "p6", code: "161126TOPA", amountOnSms: 3000, status: "pending" },
      { id: "p7", code: "QWERTYUIOP", amountOnSms: 2500, status: "pending" },
      { id: "p8", code: "ZAQ1W3SX5C", amountOnSms: 1000, status: "verified" },
      { id: "p9", code: "EDC4R6FV8T", amountOnSms: 2000, status: "verified" },
      { id: "p10", code: "GBH7N9JM2K", amountOnSms: 1000, status: "verified" },
      { id: "p11", code: "LOP0I8UY6T", amountOnSms: 700, status: "flagged" },
      { id: "p12", code: "MKJ9U7YH5G", amountOnSms: 2000, status: "pending" },
      { id: "p13", code: "QAZ2WSX3ED", amountOnSms: 1000, status: "verified" },
      { id: "p14", code: "PLM5OKN6IJ", amountOnSms: 1000, status: "verified" },
      { id: "p15", code: "TYU8I3OP1L", amountOnSms: 1000, status: "verified" },
      { id: "p16", code: "NBV4C6XZ9M", amountOnSms: 1000, status: "verified" },
      { id: "p17", code: "ASD2F5GH7J", amountOnSms: 1000, status: "verified" },
      { id: "p18", code: "JKL9Q1WE3R", amountOnSms: 1000, status: "verified" },
      { id: "p19", code: "NBV4C6XZ9N", amountOnSms: 1000, status: "verified" },
      // Facilitator fees: verified, awaiting (nothing typed), matched, and short and flagged.
      { id: "p20", code: "FAC1JD2026", amountOnSms: 500, status: "verified" },
      { id: "p21", code: "FAC2AW2026", amountOnSms: null, status: "pending" },
      { id: "p22", code: "FAC4PM2026", amountOnSms: 500, status: "pending" },
      { id: "p23", code: "FAC5JO2026", amountOnSms: 300, status: "flagged" },
    ] satisfies Omit<Payment, "editionId">[]
  ).map((payment) => ({ ...payment, editionId: openEdition }))

  type Row = [
    id: string,
    first: string,
    last: string,
    age: number,
    gender: Gender,
    camp: CampId,
    campus: string,
    channel: Channel,
    paymentId: string | null,
    status: CamperStatus,
    registeredById: string | null,
    medical?: string,
    baptised?: boolean,
  ]

  const openRows: Row[] = [
    // Awaiting payment checks: nothing typed yet, short, matched, over.
    ["c1", "Kevin", "Zawadi", 21, "Male", "MYA", "Hill City", "Online", "p1", "Registered", "u2"],
    ["c2", "Faith", "Mutiso", 17, "Female", "MYF", "Kisumu", "Online", "p2", "Registered", "u2"],
    ["c7", "Dan", "Otieno", 20, "Male", "MYA", "Mathare", "Online", "p5", "Registered", "u3"],
    ["c8", "Rachel", "Atieno", 15, "Female", "MYF", "Karen", "Online", "p6", "Registered", "u4"],
    ["c9", "Grace", "Atieno", 14, "Female", "MYF", "Karen", "Online", "p6", "Registered", "u4", "Deaf"],
    // Desk registrations: payment still to verify (pending, matched, over) or flagged.
    ["c3", "Ann", "Njeri", 16, "Female", "MYF", "Kitengela", "Walk-in", "p3", "Registered", "u5"],
    ["c11", "Samuel", "Kiprono", 19, "Male", "MYA", "Madaraka", "Walk-in", "p7", "Registered", "u2"],
    ["c17", "Naomi", "Njeri", 18, "Female", "MYA", "Mashariki", "Walk-in", "p12", "Registered", "u2"],
    // Flagged payment, special needs.
    ["c16", "Daniel", "Kiptoo", 15, "Male", "MYF", "Mashariki", "Online", "p11", "Registered", "u4", "Down syndrome"],
    // Verified: a family on one code, a couple, singles with medical notes.
    ["c4", "Melvin", "Zawadi", 25, "Male", "MYA", "Downtown", "Online", "p4", "Registered", "u3"],
    ["c5", "Kelvin", "Zawadi", 21, "Male", "MYA", "Downtown", "Online", "p4", "Registered", "u3"],
    ["c6", "Tevin", "Zawadi", 18, "Male", "MYA", "Downtown", "Online", "p4", "Registered", "u3"],
    ["c12", "Mary", "Wanjiku", 16, "Female", "MYF", "Kitengela", "Online", "p8", "Registered", "u4", undefined, true],
    ["c13", "Peter", "Njoroge", 22, "Male", "MYA", "Hill City", "Online", "p9", "Registered", "u3", "Type 1 diabetes"],
    ["c14", "Lucy", "Njoroge", 20, "Female", "MYA", "Hill City", "Online", "p9", "Registered", "u3", "Epilepsy"],
    ["c15", "Esther", "Achieng", 23, "Female", "MYA", "Hill City", "Online", "p10", "Registered", "u5", undefined, true],
    ["c18", "Brian", "Mwangi", 16, "Male", "MYF", "Lavington", "Online", "p13", "Registered", "u5"],
    ["c24", "Felix", "Mwangi", 17, "Male", "MYF", "Hill City", "Online", "p18", "Registered", null, "Sinuses"],
    // Verified but not arrived yet.
    ["c21", "Amara", "Njeri", 24, "Female", "MYA", "Downtown", "Online", "p15", "Registered", null, "Autistic"],
    ["c22", "Brian", "Otieno", 16, "Male", "MYF", "Downtown", "Online", "p16", "Registered", null],
    ["c23", "Cynthia", "Wambui", 22, "Female", "MYA", "Downtown", "Online", "p17", "Registered", null, "Asthmatic"],
    // Two campers not from Mavuno (campus Invited).
    ["c20", "Hannah", "Kamau", 16, "Female", "MYF", "Invited", "Online", "p14", "Registered", "u4"],
    ["c25", "Ibrahim", "Hassan", 20, "Male", "MYA", "Invited", "Online", "p19", "Registered", null, "Protein allergy"],
  ]

  // Waivers: campers who pay nothing. "Walk-in" waivers are issued at the desk; "In advance" ones before camp.
  type WaiverRow = [
    id: string,
    first: string,
    last: string,
    age: number,
    gender: Gender,
    phone: string,
    camp: CampId,
    campus: string,
    baptised: boolean,
    source: "Walk-in" | "In advance",
    issuedAt: Date,
    issuedById: string,
  ]
  const waiverRows: WaiverRow[] = [
    ["c26", "Joy", "Atieno", 15, "Female", "0711203344", "MYF", "Mashariki", false, "In advance", at(10, 20, 15, 40), "u2"],
    ["c27", "Paul", "Njoroge", 22, "Male", "0722450918", "MYA", "Hill City", true, "Walk-in", at(10, 19, 11, 5), "u1"],
  ]

  const named: Camper[] = [
    ...openRows.map(([id, first, last, age, gender, camp, campus, channel, paymentId, status, registeredById, medical, baptised], index): Camper => ({
      id,
      editionId: openEdition,
      camp,
      firstName: first,
      lastName: last,
      age,
      gender,
      phone: phoneAt(index + 1),
      baptised: baptised ?? index % 4 === 1,
      fromMavuno: campus !== invitedCampus,
      campus,
      church: campus === invitedCampus ? (id === "c25" ? "PCEA" : "Kenya Youth Fellowship") : "",
      medical: medical ?? "",
      contact: contactFor(camp, last, index),
      channel,
      registeredById,
      paymentId,
      waiver: null,
      status,
    })),
    ...waiverRows.map(([id, first, last, age, gender, phone, camp, campus, baptised, source, issuedAt, issuedById], index): Camper => ({
      id,
      editionId: openEdition,
      camp,
      firstName: first,
      lastName: last,
      age,
      gender,
      phone,
      baptised,
      fromMavuno: true,
      campus,
      church: "",
      medical: "",
      contact: contactFor(camp, last, index + 30),
      channel: "Walk-in",
      registeredById: issuedById,
      paymentId: null,
      waiver: { issuedAt, issuedById, source },
      status: "Registered",
    })),
  ]

  // The open edition's other registrations, so the totals look like a real camp (about 130 campers on 90-odd M-Pesa codes) next to the
  // hand-made rows above, which show every state. Mostly verified and arrived, a few awaiting, two flagged. Generated, not typed.
  const bulkFirst = [
    "Amani",
    "Beatrice",
    "Caleb",
    "Dorcas",
    "Elijah",
    "Faith",
    "Gideon",
    "Hellen",
    "Isaac",
    "Janet",
    "Kelvin",
    "Linet",
    "Martin",
    "Nancy",
    "Okoth",
    "Pauline",
    "Ronald",
    "Sharon",
    "Titus",
    "Vivian",
    "Wycliffe",
    "Zipporah",
    "Alex",
    "Betty",
    "Collins",
    "Diana",
    "Eric",
    "Gladys",
    "Harun",
    "Irene",
  ]
  const bulkLast = [
    "Odhiambo",
    "Wekesa",
    "Mwende",
    "Kimani",
    "Ouma",
    "Chepkoech",
    "Mutiso",
    "Karanja",
    "Nyongesa",
    "Wafula",
    "Cheruiyot",
    "Omondi",
    "Muthoni",
    "Langat",
    "Simiyu",
    "Wangari",
    "Barasa",
    "Koech",
    "Maina",
    "Adhiambo",
  ]
  // The sample fees (camp-data.ts: KES 1,000 online, 2,000 at the desk), typed here because camp-data reads this file.
  const bulkFamily = [1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 1, 2]
  let bulkSeed = 20260
  const bulkRandom = () => (bulkSeed = (bulkSeed * 1103515245 + 12345) % 2147483648) / 2147483648
  const bulkCodeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"
  const bulkCodes = new Set(openPayments.map((payment) => payment.code))
  function bulkCode() {
    for (;;) {
      let code = "QRSTUVWXYZ"[Math.floor(bulkRandom() * 10)]
      for (let i = 0; i < 9; i++) code += bulkCodeChars[Math.floor(bulkRandom() * bulkCodeChars.length)]
      if (!bulkCodes.has(code) && codeConcerns(code, [...bulkCodes]).length === 0 && /\d.*\d/.test(code) && /[A-Z].*[A-Z].*[A-Z]/.test(code)) {
        bulkCodes.add(code)
        return code
      }
    }
  }
  const bulkPayments: Payment[] = []
  const bulkCampers: Camper[] = []
  const stafferIds = ["u2", "u3", "u4", "u5"]
  let bulkIndex = 0
  for (let n = 1; n <= 72; n++) {
    const camp: CampId = bulkRandom() < 0.55 ? "MYF" : "MYA"
    const last = bulkLast[Math.floor(bulkRandom() * bulkLast.length)]
    const size = bulkFamily[n % bulkFamily.length]
    const walkIn = n % 9 === 4
    const family = Array.from({ length: size }, (_, member): Camper => {
      bulkIndex += 1
      const seed = bulkIndex
      const invited = seed % 13 === 0
      const campus = invited ? invitedCampus : allCampuses[Math.floor(bulkRandom() * allCampuses.length)]
      return {
        id: `b${seed}`,
        editionId: openEdition,
        camp,
        firstName: bulkFirst[(seed * 7 + member) % bulkFirst.length],
        lastName: last,
        age: camp === "MYF" ? 14 + (seed % 4) : 18 + ((seed * 3) % 9),
        gender: bulkRandom() < 0.5 ? "Female" : "Male",
        phone: phoneAt(seed + 100),
        baptised: seed % 5 === 2,
        fromMavuno: !invited,
        campus,
        church: invited ? ["PCEA", "ACK", "Redeemed", "Winners"][seed % 4] : "",
        medical: seed % 17 === 0 ? "Asthmatic" : seed % 29 === 0 ? "Allergy" : "",
        contact: contactFor(camp, last, seed + 200),
        channel: walkIn ? "Walk-in" : "Online",
        registeredById: walkIn ? stafferIds[seed % stafferIds.length] : null,
        paymentId: `bp${n}`,
        waiver: null,
        status: "Registered",
      }
    })
    const total = family.reduce((sum, camper) => sum + (camper.channel === "Online" ? 1000 : 2000), 0)
    const flagged = n === 19 || n === 52
    const pending = !flagged && n % 8 === 3
    const status: PaymentStatus = flagged ? "flagged" : pending ? "pending" : "verified"
    const amountOnSms = flagged ? total - 200 : pending ? [null, total, total - 100][n % 3] : total
    bulkPayments.push({ id: `bp${n}`, editionId: openEdition, code: bulkCode(), amountOnSms, status })
    bulkCampers.push(...family)
  }

  // Earlier editions: every camper paid and has left.
  const firstNames = [
    "Amara",
    "Brian",
    "Cynthia",
    "Daniel",
    "Esther",
    "Felix",
    "Hannah",
    "Ibrahim",
    "Joy",
    "Kevin",
    "Lilian",
    "Moses",
    "Naomi",
    "Oscar",
    "Purity",
    "Quincy",
    "Ruth",
    "Samuel",
    "Tabitha",
    "Victor",
  ]
  const lastNames = ["Njeri", "Otieno", "Wambui", "Kiptoo", "Achieng", "Mwangi", "Kamau", "Hassan", "Atieno", "Mutua", "Chebet", "Kariuki"]
  const medicalSamples = ["", "", "", "Asthmatic", "Deaf", "Protein allergy", "", "Epilepsy", "", "Sinuses", "", "Down syndrome", "Anxiety"]

  const pastEditionIds = ["aug-2026", "easter-2026"]
  const pastPayments: Payment[] = []
  const pastCampers: Camper[] = pastEditionIds.flatMap((editionId, editionIndex) =>
    Array.from({ length: 8 }, (_, index): Camper => {
      const seed = editionIndex * 8 + index
      const camp: CampId = seed % 3 === 0 ? "MYA" : "MYF"
      const last = lastNames[(seed * 5) % lastNames.length]
      const paymentId = `${editionId}-p${index + 1}`
      pastPayments.push({
        id: paymentId,
        editionId,
        code: `QJ${String(seed * 104729 + 7)
          .padStart(8, "0")
          .slice(0, 8)}`,
        amountOnSms: 1000,
        status: "verified",
      })
      return {
        id: `${editionId}-c${index + 1}`,
        editionId,
        camp,
        firstName: firstNames[(seed * 3) % firstNames.length],
        lastName: last,
        age: camp === "MYF" ? 14 + (seed % 4) : 18 + (seed % 9),
        gender: seed % 2 === 0 ? "Female" : "Male",
        phone: phoneAt(seed + 60),
        baptised: seed % 4 === 1,
        fromMavuno: true,
        campus: allCampuses[(seed * 7) % allCampuses.length],
        church: "",
        medical: medicalSamples[seed % medicalSamples.length],
        contact: contactFor(camp, last, seed + 20),
        channel: "Online",
        registeredById: null,
        paymentId,
        waiver: null,
        status: "Checked out",
      }
    })
  )

  // Earlier editions' facilitator fees, all verified.
  const pastFacilitatorPayments: Payment[] = [
    { id: "aug-2026-fp1", editionId: "aug-2026", code: "FAB1KM2026", amountOnSms: 500, status: "verified" },
    { id: "aug-2026-fp2", editionId: "aug-2026", code: "FAB2SM2026", amountOnSms: 500, status: "verified" },
    { id: "aug-2026-fp3", editionId: "aug-2026", code: "FAB3NH2026", amountOnSms: 500, status: "verified" },
    { id: "easter-2026-fp1", editionId: "easter-2026", code: "FAE1DK2026", amountOnSms: 500, status: "verified" },
    { id: "easter-2026-fp3", editionId: "easter-2026", code: "FAE3VC2026", amountOnSms: 500, status: "verified" },
  ]
  const payments: Payment[] = [...openPayments, ...bulkPayments, ...pastPayments, ...pastFacilitatorPayments]
  const campers: Camper[] = [...named, ...bulkCampers, ...pastCampers]
  // Sample registration times, spread over the weeks before camp. The server sends the real ones (registrations.created_at).
  campers.forEach((camper, index) => {
    if (camper.paymentId !== null && camper.discountPercent === undefined && index % 9 === 4) camper.discountPercent = 50
    if (camper.paymentId === null && camper.waiver === null && camper.discountPercent === undefined) camper.discountPercent = 100
    camper.registeredAt ??= new Date(2026, 9, 1 + (index % 28), 8 + (index % 11), (index * 13) % 60).toISOString()
  })
  type FacilitatorRow = [
    id: string,
    first: string,
    last: string,
    age: number,
    gender: Gender,
    phone: string,
    team: string,
    camp: CampId | "Both",
    campus: string,
    status: CamperStatus,
    medical: string,
    feeWaived: boolean,
    paymentId: string | null,
  ]
  const withContact = (rows: FacilitatorRow[], editionId: string): Facilitator[] =>
    rows.map(([id, first, last, age, gender, phone, team, camp, campus, status, medical, feeWaived, paymentId], index) => ({
      id,
      editionId,
      firstName: first,
      lastName: last,
      age,
      gender,
      phone,
      team,
      camp,
      campus,
      contact: {
        firstName: ["Joseph", "Agnes", "Daniel", "Beatrice", "Stephen", "Lydia"][index % 6],
        lastName: last,
        phone: phoneAt(index + 300),
        relationship: "Parent",
      },
      status,
      medical,
      feeWaived,
      paymentId,
    }))

  // Open edition: five facilitators, covering every team size and state. John Doe, the signed-in user, serves both camps.
  const openFacilitators = withContact(
    [
      ["f1", "John", "Doe", 38, "Male", "0712345678", "Media team", "Both", "Hill City", "Registered", "", false, "p20"],
      ["f2", "Agnes", "Wairimu", 29, "Female", phoneAt(202), "Kitchen crew", "MYF", "Karen", "Registered", "", false, "p21"],
      ["f3", "Lydia", "Chebet", 24, "Female", phoneAt(203), "Worship team", "MYF", "Kikuyu", "Registered", "", true, null],
      ["f4", "Peter", "Mwai", 41, "Male", phoneAt(204), "Security", "MYA", "Lavington", "Registered", "", false, "p22"],
      ["f5", "Joseph", "Odhiambo", 33, "Male", phoneAt(205), "Kitchen crew", "Both", "Kisumu", "Registered", "Asthmatic", false, "p23"],
    ],
    openEdition
  )
  // Earlier editions: three each, all left.
  const pastFacilitators = [
    ...withContact(
      [
        ["f6", "Beatrice", "Kamau", 27, "Female", phoneAt(206), "Kitchen crew", "MYF", "Bondo", "Checked out", "", false, "aug-2026-fp1"],
        ["f7", "Stephen", "Mutua", 35, "Male", phoneAt(207), "Security", "MYA", "Chuka", "Checked out", "", false, "aug-2026-fp2"],
        ["f8", "Naomi", "Hassan", 26, "Female", phoneAt(208), "Worship team", "Both", "Juja", "Checked out", "Deaf", false, "aug-2026-fp3"],
      ],
      "aug-2026"
    ),
    ...withContact(
      [
        ["f9", "Daniel", "Kiptoo", 30, "Male", phoneAt(209), "Media team", "MYF", "Donholm", "Checked out", "", false, "easter-2026-fp1"],
        ["f10", "Ruth", "Atieno", 28, "Female", phoneAt(210), "Kitchen crew", "MYA", "Limuru", "Checked out", "Sinuses", true, null],
        ["f11", "Victor", "Chebet", 44, "Male", phoneAt(211), "Security", "Both", "Diani", "Checked out", "", false, "easter-2026-fp3"],
      ],
      "easter-2026"
    ),
  ]
  const facilitators: Facilitator[] = [...openFacilitators, ...pastFacilitators]
  facilitators.forEach((facilitator, index) => {
    facilitator.registeredAt ??= new Date(2026, 9, 1 + (index % 20), 9 + (index % 8), (index * 17) % 60).toISOString()
  })
  return { payments, campers, facilitators }
}
