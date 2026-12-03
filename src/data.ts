export const asset = (p: string) => import.meta.env.BASE_URL + p;

export type ProjectSectionImage = {
  src: string;
  alt: string;
  caption?: string;
};

export type ProjectSection = {
  title: string;
  text: string;
  images?: ProjectSectionImage[];
};

export type Decision = {
  /** What was chosen, in a few words. */
  choice: string;
  /** Why, grounded in the research on Behance. Rewa should confirm these match her reasoning. */
  because: string;
};

export type Project = {
  id: string;
  title: string;
  category: string;
  discipline: 'Product' | 'Research' | 'Visual';
  year: string;
  tools: string[];
  team: string;
  /** What Rewa did. Only filled in where it is known (solo work); team projects show "ask me what I led". */
  role?: string;
  duration?: string;
  context: string;
  image: string | null;
  poster?: string;
  /** One line under the card on the Work list: the claim a recruiter should remember. */
  hook: string;
  intro: string;
  challenge: string;
  response: string;
  /** Why the work matters to a team or a founder. No measured outcomes: none of these projects measured any. */
  why: string;
  decisions: Decision[];
  facts: string[];
  sections: ProjectSection[];
  flow: [string, string, string, string];
  /** What she would test next. Shows the work was never validated with users, honestly, and what she'd do about it. */
  next: string[];
  link?: string;
};

export const featuredProject: Project = {
  id: 'neonatal',
  title: 'Real-Time Neonatal Care Monitoring',
  category: 'Clinical UX / Doctor Dashboard',
  discipline: 'Product',
  year: '2025',
  tools: ['Figma'],
  team: 'Solo',
  role: 'Everything: research, information architecture, UI and the 10-screen prototype',
  context: 'NICU clinical workflow research and centralized real-time dashboard design to reduce alarm fatigue and improve infant care coordination.',
  image: asset('assets/projects/behance/neonatal-macbook.webp'),
  poster: asset('assets/projects/behance/neonatal-macbook.webp'),
  hook: 'A NICU dashboard that shows a doctor which baby needs them first.',
  intro: 'A NICU dashboard that shows a doctor which baby needs them first.',
  challenge: 'NICU doctors look after several critically ill infants at once, but the vitals are spread across separate bedside monitors and handwritten logs. Frequent false alarms teach staff to tune them out, and that is how a real early warning gets missed.',
  response: 'A doctor dashboard fed by a caregiver logging app. Five vitals for every infant, every bed sorted into Critical, Warning or Stable, and an alert feed grouped by type, prototyped across 10 linked screens.',
  why: 'The monitors already exist. What is missing is one view that ranks urgency, so the doctor\'s first glance lands on the right bed.',
  decisions: [
    {
      choice: 'Triage state first, numbers second.',
      because: 'A doctor scanning a ward needs to know which bed to walk to before reading any value. Critical, Warning and Stable answer that at a glance; the numbers are one step deeper.'
    },
    {
      choice: 'Alerts grouped by type, not one long stream.',
      because: 'Alarm fatigue comes from a flat list of beeps. Grouping by Low SpO2, Apnea and Fever turns the noise into a short list a doctor can work through.'
    },
    {
      choice: 'Live camera feed beside the vitals.',
      because: 'The numbers say something is wrong; the feed lets the doctor look at the baby before deciding to get up.'
    },
    {
      choice: 'Only five parameters.',
      because: 'Heart rate, breathing, SpO2, feeding and temperature cover the everyday decisions. Adding more would bring back the clutter the dashboard exists to remove.'
    }
  ],
  facts: [
    'Benchmarked 7 monitoring makers: Philips, GE Healthcare, Dräger, Medtronic, Masimo, Mindray, Nihon Kohden',
    'Found 3 core limits in today\'s systems: wired sensors, data split across devices, and alarm fatigue',
    '5 parameters tracked: heart rate, respiratory rate, SpO2, feeding and temperature',
    '10 linked prototype screens, shown with a sample ward of 12 infants (2 critical, 15 alerts)'
  ],
  sections: [
    {
      title: 'What doctors and nurses need',
      text: 'Doctors make high-stakes calls from scattered data; nurses log vitals by hand while being interrupted constantly. Both need one place where the vitals come together and alerts arrive without adding to the noise.',
      images: [
        {
          src: asset('assets/projects/behance/neonatal-needs.webp'),
          alt: 'Doctors Needs, Challenges and Pain Points diagram',
          caption: 'Research findings: responsibilities, challenges, pain points and expectations of NICU doctors'
        }
      ]
    },
    {
      title: 'Three layers, in the order a doctor looks',
      text: 'The ward summary first (how many infants, how many critical), then each infant (bed, live feed, vitals, last updated), then the alert panel sorted by type.',
      images: [
        {
          src: asset('assets/projects/behance/neonatal-ia.webp'),
          alt: 'Neonatal Care Information Architecture diagram',
          caption: 'Information architecture: home dashboard, infant overview, daily summary and alerts'
        }
      ]
    },
    {
      title: 'Ten screens, one clickable flow',
      text: 'A doctor can go from the ward summary to one infant\'s vitals, live feed and alerts, and back again, without losing their place.',
      images: [
        {
          src: asset('assets/projects/behance/neonatal-flow.webp'),
          alt: 'Figma Interactive Prototype Flow across 10 screens',
          caption: 'Prototype wireflow: ward cards, live video and alert drill-downs'
        }
      ]
    },
    {
      title: 'The final workstation UI',
      text: 'Soft lavender keeps a screen that is watched all night calm; high-contrast status pills make sure a critical bed still stands out instantly.',
      images: [
        {
          src: asset('assets/projects/behance/neonatal-imac.webp'),
          alt: 'Neonatal Care Doctor Dashboard UI on iMac workstation',
          caption: 'Doctor dashboard with infant cards, alerts and live nursery feeds (sample data)'
        }
      ]
    }
  ],
  flow: ['NICU Workflow Research', 'Parameter Definition', 'System Architecture', 'Hi-Fi Clinical UI'],
  next: [
    'Put the prototype in front of NICU doctors and nurses and time how fast they find the critical bed.',
    'Test the alert grouping in a simulated night shift, when fatigue is at its worst.',
    'Decide who is allowed to silence an alert, and what gets recorded when they do.'
  ],
  link: 'https://www.behance.net/gallery/240404431/Real-Time-Neonatal-Care-Monitoring-Doctors-Dashboard'
};

export const projects: Project[] = [
  {
    id: 'manjha',
    title: 'Manjha AI',
    category: 'AI Product / Matrimony UX',
    discipline: 'Product',
    year: '2025',
    tools: ['Figma', 'Photoshop'],
    team: 'Team of 4 (Suraj Mourya, Soumya Choudhary, Rewa Mehta, Princy Yadav)',
    duration: '1-week sprint',
    context: '1-week design sprint addressing conversational drop-off, decision anxiety, and trust in Indian matrimony applications.',
    image: asset('assets/projects/behance/manjha-cover.webp'),
    hook: 'An opt-in AI coach for the moment matrimony chats go cold.',
    intro: 'An opt-in AI coach for the moment matrimony chats go cold: the reply after "hi".',
    challenge: 'Matrimony chats in India often die after the first message. People worry about saying the wrong thing, fall back on stiff, formal replies, and the conversation loses momentum.',
    response: 'A coach that learns how you talk over your first 10 chats, suggests respectful replies in the moment, and shows a vibe-compatibility score, with Aadhaar and video KYC so the person on the other side is real.',
    why: 'None of the six platforms we benchmarked help with the conversation itself. They stop at the match; Manjha starts there.',
    decisions: [
      {
        choice: 'Scored 10 AI ideas before designing any of them.',
        because: 'A one-week sprint can carry one idea well. Six criteria, ethics among them, picked Conversation Coach (54), Compatibility Analyzer (52) and Persona Builder (51).'
      },
      {
        choice: 'The AI suggests replies. It never sends them.',
        because: 'The match should be talking to a person, not a bot. The AI drafts; the user decides.'
      },
      {
        choice: 'Opt-in, and easy to switch off.',
        because: 'Users can pause it, reset it, delete their history or turn it off. In a matrimony app, trust is the product.'
      },
      {
        choice: 'Verification before coaching.',
        because: 'A better conversation with a fake profile is worse than none, so Aadhaar and video KYC come first.'
      }
    ],
    facts: [
      'Benchmarked Shaadi.com, Aisle, Bharat Matrimony, Jeevansathi, Elite and Betterhalf.ai',
      '10 AI directions scored on desirability, feasibility, scalability, group interest, ethics and learning impact',
      'Privacy controls: pause, reset, delete history, or turn the AI off at any time',
      'Two-step verification: Aadhaar KYC and video KYC'
    ],
    sections: [
      {
        title: 'Where matrimony chats stall',
        text: 'The same blocks kept coming up: chats felt dry or formal, people froze after the greeting, and fear of being judged stopped them from sounding like themselves.',
        images: [
          {
            src: asset('assets/projects/behance/manjha-painpoints.webp'),
            alt: 'Pain points in Indian matrimony chats',
            caption: 'Formal tone, decision anxiety, emotional fatigue and lost momentum'
          }
        ]
      },
      {
        title: 'The gap in the market',
        text: 'Incumbent platforms compete on caste and horoscope filters. None of them help people actually talk to each other.',
        images: [
          {
            src: asset('assets/projects/behance/manjha-competitors.webp'),
            alt: 'Competitor Analysis table across Indian matrimony platforms',
            caption: 'Benchmarking Shaadi.com, Aisle, Bharat Matrimony, Jeevansathi, Elite and Betterhalf'
          }
        ]
      },
      {
        title: 'How the idea was chosen',
        text: '10 feature ideas scored across six criteria, so the sprint went into the one with the best case, not the most exciting one.',
        images: [
          {
            src: asset('assets/projects/behance/manjha-scoring.webp'),
            alt: 'Scoring Matrix evaluating 10 AI feature concepts',
            caption: 'Scoring matrix that picked the top 3 directions'
          }
        ]
      },
      {
        title: 'The coach, in the chat',
        text: 'The Persona Builder learns your style over the first 10 chats, unlocking vibe levels and badges, while the coach suggests icebreakers and replies that fit the culture.',
        images: [
          {
            src: asset('assets/projects/behance/manjha-phones.webp'),
            alt: 'Manjha AI mobile interface screens',
            caption: 'Persona Builder onboarding and in-chat coaching screens'
          }
        ]
      }
    ],
    flow: ['Pain Discovery', 'Matrix Scoring', 'Consent Architecture', 'Coach Interface'],
    next: [
      'Test whether suggested replies sound like the user, or like a script.',
      'Compare how many coached and uncoached chats are still going a day later.',
      'See how parents who help run profiles feel about an AI in the chat.'
    ],
    link: 'https://www.behance.net/gallery/239610799/Manjha-AI-A-conversational-coach-Matrimony-App'
  },
  {
    id: 'dating',
    title: 'Swipe. Match. Ghost. Scam?',
    category: 'UX Research / Trust & Safety in Dating',
    discipline: 'Research',
    year: '2025',
    tools: ['Figma', 'Google Docs', 'Google Forms'],
    team: 'Team of 2 (Itika Kumar & Rewa Mehta)',
    context: 'Qualitative UX research study investigating psychological safety, catfishing, and fraud vectors on Indian dating platforms.',
    image: asset('assets/projects/behance/dating-cover.webp'),
    hook: 'Why Indians stop trusting dating apps, from 60 people and live sessions.',
    intro: 'Why dating apps in India lose their users\' trust, and six design fixes that start from what people actually do.',
    challenge: 'India is one of Bumble\'s biggest markets, yet fake profiles, scams and ghosting are so common that many users, especially women, treat every match with suspicion or quit.',
    response: 'A literature review, live swiping sessions we observed, and a survey of 60 people coded into themes. That produced three personas and six fixes: two-step verification, scam alerts, quick reporting, a safety hub, safe messaging and AI scam detection.',
    why: 'Each fix is tied to a moment we watched users hesitate: a suspicious photo, a request to move to WhatsApp, a match that goes quiet.',
    decisions: [
      {
        choice: 'Watched people swipe, not only asked them.',
        because: 'What people say about trust and what they do are different. Live sessions showed instant skips on shirtless gym photos, trust built on shared music or books, and suspicion the moment a match asks for WhatsApp or Instagram.'
      },
      {
        choice: 'Personas built on attitude, not age.',
        because: 'The Burnt-Out Believer, the Cautious Explorer and the Disillusioned Quitter each need a different fix. Demographics alone would not show that.'
      },
      {
        choice: 'Prevent harm before reporting it.',
        because: 'Five of the six fixes act before anything goes wrong. Quick reporting is there for what still slips through.'
      }
    ],
    facts: [
      'India is 15.7% of Bumble\'s global traffic, with 50M active users in 2025',
      'A 70:30 male-to-female ratio makes women users especially cautious',
      'Top 5 fraud types: catfishing, extortion, phishing links, romance scams, crypto fraud',
      '60 survey responses coded into themes, plus observed live swiping sessions'
    ],
    sections: [
      {
        title: 'The scale of the trust problem',
        text: 'Fast growth on one side; on the other, an estimated half of profiles fake, a 70:30 gender split, and five recurring kinds of fraud, from catfishing to crypto scams.',
        images: [
          {
            src: asset('assets/projects/behance/dating-stats.webp'),
            alt: 'Context stats on Indian dating app market and trust vulnerabilities',
            caption: '15.7% of Bumble traffic, 50M users, and the top 5 fraud types'
          }
        ]
      },
      {
        title: 'What we saw people do',
        text: 'Small decisions decide trust: an instant skip on a gym selfie, a warm reaction to a shared book, a pull back the moment someone asks to move off the app.',
        images: [
          {
            src: asset('assets/projects/behance/dating-hmw.webp'),
            alt: 'Key takeaways and How Might We problem statement',
            caption: 'Four key findings and the How Might We question they led to'
          }
        ]
      },
      {
        title: 'Six fixes, each with a reason',
        text: 'From verified badges and AI scam flags to safety tips and a check-in after the date, each fix is paired with the user problem it answers.',
        images: [
          {
            src: asset('assets/projects/behance/dating-solutions.webp'),
            alt: 'Six design solutions for trust and safety in dating apps',
            caption: 'Verified profiles, scam alerts, quick reporting, safety hub, safe messaging, AI detection'
          }
        ]
      }
    ],
    flow: ['Contextual Inquiry', 'Thematic Coding', 'Persona Formulation', 'Safety Architecture'],
    next: [
      'Turn the two strongest fixes, verification and scam alerts, into screens.',
      'Test the scam alert wording with women users, so it reads as protective, not paranoid.'
    ],
    link: 'https://www.behance.net/gallery/226150187/UX-Research-on-Dating-Apps'
  },
  {
    id: 'leaflet',
    title: 'Leaflet',
    category: 'Mobile UX / Habit Building',
    discipline: 'Product',
    year: '2025',
    tools: ['Figma', 'Canva'],
    team: 'Solo · NIFT New Delhi M.Des project',
    role: 'Everything: research, positioning, feature framework and mobile UI',
    context: 'Academic UX research and interaction design addressing digital attention spans and guilt-free reading consistency.',
    image: asset('assets/projects/behance/leaflet-cover.webp'),
    hook: 'A reading app designed around the real reason people quit: guilt.',
    intro: 'A reading app designed around the real reason people quit reading apps: guilt.',
    challenge: '82% of readers set a yearly reading goal and only 45% reach it. The missed goal turns into guilt, and the guilt turns into deleting the app.',
    response: 'Small daily reads, a scanner that turns a photographed book page into illustrated panels, silent reading rooms that show readers nearby, and streak tracking that is gentle about missed days.',
    why: 'Goodreads, Blinkist and Headway track books or shorten them. Leaflet is aimed at the feeling that stops people opening them.',
    decisions: [
      {
        choice: 'Small daily reads instead of whole-book goals.',
        because: 'A goal you can meet today builds a habit. A 24-book goal mostly builds guilt.'
      },
      {
        choice: 'Silent rooms, not chat.',
        because: 'Readers want company, not conversation. Seeing "3 around you" gives gentle accountability without pulling them out of the page.'
      },
      {
        choice: 'Streaks that are gentle about a missed day.',
        because: 'A broken streak is exactly the moment of guilt the app exists to remove.'
      }
    ],
    facts: [
      'Goodreads survey: 82% set yearly reading goals, only 45% finish them',
      '60–70% of readers abandon books halfway; 1 in 4 apps is deleted after one use',
      'Audited against Goodreads, Blinkist and Headway; none offer illustrated panels, silent rooms or reflections'
    ],
    sections: [
      {
        title: 'From why people quit to what to build',
        text: 'Four reasons people stop reading (no focus, tracking without a habit, reading alone, guilt), each matched to one feature: daily reads, illustrated panels, silent rooms and short reflections.',
        images: [
          {
            src: asset('assets/projects/behance/leaflet-problem-solution.webp'),
            alt: 'Leaflet Problem and Solution mapping table',
            caption: 'Each reading barrier mapped to the feature that answers it'
          }
        ]
      },
      {
        title: 'A book page, made lighter',
        text: 'Photograph a page of any printed book and Leaflet turns the dense text into illustrated panels with the key points highlighted.',
        images: [
          {
            src: asset('assets/projects/behance/leaflet-ai-scanner.webp'),
            alt: 'AI-Powered Book Scanner and Illustrated Reading Screen',
            caption: 'Page scanner turning printed text into illustrated reading panels'
          }
        ]
      },
      {
        title: 'Reading alone, together',
        text: 'Free extracts sorted by mood, and a silent room that shows how many people nearby are reading right now.',
        images: [
          {
            src: asset('assets/projects/behance/leaflet-explore.webp'),
            alt: 'Leaflet Explore page and Discover feed',
            caption: 'Discover feed and the silent reading room'
          }
        ]
      }
    ],
    flow: ['Attention Research', 'Competitor Audit', 'Feature Framework', 'Interactive App UI'],
    next: [
      'Test whether gentle streaks keep people reading longer than strict ones.',
      'Check that the illustrated panels lead people back to the book, rather than replacing it.'
    ],
    link: 'https://www.behance.net/gallery/238351011/Leaflet-UXUI-Research-and-Design'
  },
  {
    id: 'upsc',
    title: 'Survival of the Fittest',
    category: 'Systems Design / Sustainability Thinking',
    discipline: 'Research',
    year: '2025',
    tools: ['Figma', 'Procreate'],
    team: 'Team of 6 (Lisha Batra, Swagat Mohapatra, Vangogh, Desingh Paal, Rewa Mehta, Suraj Mourya)',
    context: 'Systems-level field investigation of Delhi’s Old Rajinder Nagar coaching hub following the tragic 2024 basement flooding incident.',
    image: asset('assets/projects/behance/upsc-cover.webp'),
    hook: 'A systems map of Delhi\'s UPSC coaching trap, and three ways out.',
    intro: 'A systems map of Delhi\'s UPSC coaching economy, and three ways out for the 99.93% who don\'t make the final list.',
    challenge: 'About 1.5 lakh aspirants move to Old Rajinder Nagar every year for roughly 1,000 final seats. They spend around four years and ₹30–35k a month, often studying in unsafe basements, and leave with nothing to show if they don\'t clear.',
    response: 'Field interviews across six parts of aspirants\' lives, then three systems maps. Three interventions came out of them: a degree for those who clear prelims or mains, a part-time job exchange, and an online Rajinder Nagar.',
    why: 'The 2024 basement flooding was treated as a building-safety failure. The map shows it as the output of a loop of fees, debt and competition, and that loop is where the fixes have to go.',
    decisions: [
      {
        choice: 'Map the system before proposing anything.',
        because: 'Fixing one symptom, like basement libraries, leaves the loop that creates it untouched.'
      },
      {
        choice: 'Design exits, not better coaching.',
        because: 'With a 0.07% success rate, the biggest need is a way out that doesn\'t mean starting from zero: credit for the stages aspirants already cleared.'
      }
    ],
    facts: [
      'The funnel: ~12 lakh applicants, ~6 lakh appear, ~10,000 clear prelims, 800–1,000 selected (0.07%)',
      'A ₹58,000 crore coaching industry; ~4 years of preparation on average',
      'Interviews across 6 areas: study conditions, food, housing, money, mental health, family'
    ],
    sections: [
      {
        title: 'The 0.07% funnel',
        text: 'Mapped where aspirants come from and how few get through: 99.93% of those who sit the exam do not make the final list.',
        images: [
          {
            src: asset('assets/projects/behance/upsc-nebula.webp'),
            alt: 'Navigating the UPSC Nebula infographic',
            caption: '12 lakh applicants, 3 exam stages, a 0.07% final success rate'
          }
        ]
      },
      {
        title: 'The loop that keeps it going',
        text: 'From the visible (dropouts, migration) down to the beliefs underneath, and a causal loop showing how fees, debt and anxiety reinforce each other.',
        images: [
          {
            src: asset('assets/projects/behance/upsc-causal.webp'),
            alt: 'Stellar Structure and Causal Loop Diagram for Old Rajinder Nagar',
            caption: 'Feedback loops linking coaching fees, debt, living hazards and competition'
          }
        ]
      },
      {
        title: 'Three ways out',
        text: 'A recognised degree for those who clear prelims or mains, a verified part-time job platform, and an online Rajinder Nagar that removes the need to move to Delhi.',
        images: [
          {
            src: asset('assets/projects/behance/upsc-solutions.webp'),
            alt: 'Three proposed solutions for UPSC aspirants',
            caption: 'Degree credit, part-time work platform, and virtual Rajinder Nagar'
          }
        ]
      }
    ],
    flow: ['Field Observation', 'Domain Mapping', 'Causal Loop Modeling', 'Intervention Blueprint'],
    next: [
      'Test the degree idea with aspirants who left after several attempts.',
      'Ask employers whether they would value a prelims or mains credential.'
    ],
    link: 'https://www.behance.net/gallery/238355051/Sustainability-Design-Thinking-Rajendra-Nagar-Delhi'
  },
  {
    id: 'greenwashed',
    title: 'Greenwashed on Wheels',
    category: 'Sustainability Research / Systems Storyboarding',
    discipline: 'Research',
    year: '2025',
    tools: ['Photoshop', 'Figma'],
    team: 'Team of 5 (Diksha, Soumya Choudhary, Itika Kumar, Rewa Mehta, Suraj Mourya)',
    context: 'Critical lifecycle analysis of electric vehicles in India questioning surface sustainability claims.',
    image: asset('assets/projects/behance/greenwashed-cover.webp'),
    hook: 'What EV ads leave out in India, told as one buyer\'s story.',
    intro: 'The real footprint of an electric car in India, from showroom to scrapyard, told as one buyer\'s story.',
    challenge: 'EVs are sold as zero-emission, but 76% of India\'s electricity comes from coal, building one emits about 4 tonnes of CO2, and a replacement battery costs ₹3–8.5 lakh.',
    response: 'An illustrated story following a buyer, Arohi, through purchase, mining, charging, upkeep and disposal, backed by 15 cited sources and ending in options she can act on: slow charging, hybrids and solar charging at work.',
    why: 'It turns a debate full of numbers into a story a non-expert can follow, and still check.',
    decisions: [
      {
        choice: 'Tell it through one buyer.',
        because: 'Numbers about grids and lithium are easy to skim past. Following Arohi\'s decisions makes each hidden cost personal.'
      },
      {
        choice: 'Cite everything.',
        because: 'A critique of green marketing can\'t make loose claims of its own. 15 academic and government sources back the story.'
      },
      {
        choice: 'End with options, not a verdict.',
        because: 'Slow charging, hybrids and workplace solar are things a buyer can do now.'
      }
    ],
    facts: [
      'Building one EV emits ~4 tonnes of CO2, about 8 years of driving to break even',
      '1 tonne of lithium uses ~2 million litres of water',
      'India\'s grid: 76% coal, 6.3% solar, 5.4% wind, 5% large hydro',
      'Battery replacement: ₹3,00,000–8,50,000, against ₹1–2k for routine EV service'
    ],
    sections: [
      {
        title: 'Where the power comes from',
        text: 'With coal making 76% of India\'s electricity, charging an EV often moves the emissions from the tailpipe to a power plant.',
        images: [
          {
            src: asset('assets/projects/behance/greenwashed-energy.webp'),
            alt: 'Electricity power sources of India donut chart and thermal plant',
            caption: 'Power sources: 76% coal, 6.3% solar, 5.4% wind, 5% hydro'
          }
        ]
      },
      {
        title: 'What it costs to own',
        text: 'Day-to-day running is cheaper than petrol, but a battery replacement of ₹3–8.5 lakh is a serious hit for a middle-class owner.',
        images: [
          {
            src: asset('assets/projects/behance/greenwashed-finances.webp'),
            alt: 'Finances table comparing EV vs Petrol Car repairs',
            caption: 'Service, brake pads, oil and battery costs, EV against petrol'
          }
        ]
      },
      {
        title: 'What a buyer can do instead',
        text: 'A slow-charging habit that protects the battery, hybrids as a bridge, and solar charging at the office.',
        images: [
          {
            src: asset('assets/projects/behance/greenwashed-solutions.webp'),
            alt: 'Possible solutions: Slow charging culture, hybrids, office solar charging',
            caption: 'Slow charging, hybrid bridges and workplace solar'
          }
        ]
      }
    ],
    flow: ['Narrative Framing', 'Supply Chain Audit', 'Grid & Cost Analysis', 'Realistic Solutions'],
    next: [
      'Show the story to first-time EV buyers and find which fact actually changes their decision.'
    ],
    link: 'https://www.behance.net/gallery/227286277/GreenWashed-on-Wheels'
  }
];

export const playgroundProjects: Project[] = [
  {
    id: 'malegaze',
    title: 'Male Gaze & Gender Norms',
    category: 'Visual Culture / Editorial Illustration',
    discipline: 'Visual',
    year: '2025',
    tools: ['Figma', 'Procreate'],
    team: 'Solo',
    role: 'Concept and illustration',
    context: 'Editorial illustration exploring patriarchal voyeurism, unsolicited advice, and women’s hyper-vigilance in public spaces.',
    image: asset('assets/projects/behance/malegaze-art.webp'),
    poster: asset('assets/projects/behance/malegaze-art.webp'),
    hook: 'The safety advice women are given, drawn as a cage.',
    intro: 'The safety advice women are given every day, drawn as a cage.',
    challenge: 'Women are told to police themselves: watch what you wear, avoid alleys, hold your keys like a weapon. The responsibility for their safety lands on them.',
    response: 'An editorial illustration of a woman surrounded by watching men, with sticky notes of that advice stuck to her face and body.',
    why: 'Makes an invisible mental load visible in one image.',
    decisions: [
      {
        choice: 'Sticky notes as the visual device.',
        because: 'Each note is a real piece of advice women are given. Stuck on together, they stop looking like care and start looking like a cage.'
      }
    ],
    facts: [
      'Original artwork in Procreate and Figma',
      'Notes include "Hold your keys like weapon" and "Yell fire not help"'
    ],
    sections: [
      {
        title: 'The image',
        text: 'A woman smokes, lost in thought, while sketched men crowd in around her. The notes on her forehead, cheeks and neck turn everyday safety advice into something she has to wear.',
        images: [
          {
            src: asset('assets/projects/behance/malegaze-illustration.webp'),
            alt: 'Male Gaze and Gender Norms illustration by Rewa Mehta',
            caption: 'Original editorial artwork by Rewa Mehta (Procreate & Figma, Oct 2025)'
          }
        ]
      }
    ],
    flow: ['Cultural Observation', 'Symbolic Synthesis', 'Hand-drawn Composition', 'Narrative Critique'],
    next: [],
    link: 'https://www.behance.net/gallery/237042977/Male-Gaze-and-Gender-Norms'
  },
  {
    id: 'care',
    title: 'Redesigning Care',
    category: 'Information Design / Healthcare Market Poster',
    discipline: 'Visual',
    year: '2025',
    tools: ['Figma'],
    team: 'Solo · NIFT New Delhi M.Des project',
    role: 'Research and information design',
    context: 'Comprehensive information design poster mapping the Indian healthcare UX market, emerging design roles, and systemic opportunity sectors.',
    image: asset('assets/projects/behance/care-infographic.webp'),
    poster: asset('assets/projects/behance/care-infographic.webp'),
    hook: 'Where a designer can help Indian healthcare, on one poster.',
    intro: 'Where a designer can help Indian healthcare, mapped on one poster.',
    challenge: 'India has 43,486 private hospitals and one doctor for every 843 people. Designers who want to work in health have no clear map of the market, the roles or where help is needed.',
    response: 'One poster that covers the market\'s growth from $90B (2014) to $380B (2023), 7 design roles, 8 areas of opportunity and the companies hiring.',
    why: 'A map of where design can help: telehealth, wearables, medication adherence, staff dashboards and patient navigation.',
    decisions: [
      {
        choice: 'Everything on one poster.',
        because: 'A designer new to healthcare needs to see the whole field before choosing a corner of it.'
      }
    ],
    facts: [
      'Market: $90B (2014), $160B (2021), $380B (2023), an estimated $638B (2025)',
      '7 roles, from UX researcher to design manager',
      '8 sectors, including telehealth, wearables, medication management and staff dashboards'
    ],
    sections: [
      {
        title: 'The poster',
        text: 'The money curves sit beside the human opportunities, across hospitals, diagnostics and long-term care.',
        images: [
          {
            src: asset('assets/projects/behance/care-infographic.webp'),
            alt: 'Redesigning Care Infographic Poster by Rewa Mehta',
            caption: 'Redesigning Care: For Better Health Through Experience Design (NIFT, May 2025)'
          }
        ]
      }
    ],
    flow: ['Market Research', 'Taxonomy Mapping', 'Visual Hierarchy', 'Poster Synthesis'],
    next: [],
    link: 'https://www.behance.net/gallery/226149499/Health-Care-Research-Infographic-Poster'
  }
];

export const email = 'rewamehta2002@gmail.com';
