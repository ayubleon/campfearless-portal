// What the welcome page shows for each camp (description, image, three lists, one item per line). Sample content until the database is connected;
// with it, lib/hydrate.ts replaces these values with what Camp setup saved. An empty image means the default image.
// Sample content, the same as the welcome page's sample data.
export type WelcomeKey = `${"myf" | "mya"}${"Description" | "Image" | "Bring" | "Expect" | "Know"}`
export type WelcomeValues = Record<WelcomeKey, string>
export const initialWelcome: WelcomeValues = {
  myfDescription: "Camp Fearless helps young people encounter Jesus, grow in faith, build godly friendships, and make disciples.",
  myfImage: "",
  myfBring:
    "Bible and a notebook\nBedding: a sleeping bag or sheets and a blanket\nToiletries and a towel\nComfortable clothes and a warm jacket\nA water bottle\nAny medication, to hand to the camp nurse at check-in",
  myfExpect:
    "Check-in from 8:00 AM on the first day\nWorship, teaching and small group sessions\nOutdoor activities and games\nMeals provided for the whole camp\nCheck-out after the closing session on the last day",
  myfKnow:
    "Keep your M-Pesa transaction code. You'll need it at check-in.\nA guardian's contact details are required for every camper under 18.\nLeave valuables at home.\nTell the registration team about any allergy or medical condition.",
  myaDescription: "A space for young adults navigating post high school life, campus, careers, and building lasting communities.",
  myaImage: "",
  myaBring:
    "Bible and a notebook\nBedding: a sleeping bag or sheets and a blanket\nToiletries and a towel\nComfortable clothes and a warm jacket\nA water bottle",
  myaExpect:
    "Check-in from 8:00 AM on the first day\nWorkshops on careers, campus life and community\nWorship, teaching and small group sessions\nMeals provided for the whole camp\nCheck-out after the closing session on the last day",
  myaKnow: "Keep your M-Pesa transaction code. You'll need it at check-in.\nTell the registration team about any allergy or medical condition.",
}
