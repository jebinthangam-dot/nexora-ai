/**
 * Stage 3: NLP Processing Module
 * - Domain / Category Detection (Smartphones, Laptops, Cars, Transportation, Education, Career, Healthcare, Insurance, Finance, Cloud, Audio, Productivity, Dynamic General)
 * - Intent Recognition & Priority Signal Extraction
 * - Category-Specific Criteria & Justified Weight Extraction (with explicit assumptions when preferences are missing)
 */

export const DOMAIN_PROFILES = {
  smartphone: {
    id: 'smartphone',
    label: 'Smartphones',
    keywords: [
      'phone', 'smartphone', 'iphone', 'galaxy', 'pixel', 'oneplus', 'xiaomi', 'samsung',
      'iqoo', 'vivo', 'oppo', 'realme', 'redmi', 'poco', 'nothing phone', 'motorola', 'bgmi',
      'smartphone camera', 'phone camera', '5g phone', 'ios', 'android', 'amoled display',
      'oled display', 'snapdragon chip', 'dimensity', 'megapixel', 'fast charging',
      'mobile phone', 'flagship phone', 's24', 's25', 'pro max'
    ],
    defaultCriteria: [
      { key: 'performance', label: 'Processor Performance', weight: 8, higherIsBetter: true, description: 'SoC speed, sustained gaming stability, and multitasking responsiveness', whyItMatters: 'Determines everyday smoothness, gaming frame stability, and multi-year longevity.' },
      { key: 'camera', label: 'Camera Quality', weight: 8, higherIsBetter: true, description: 'Daylight/low-light photos, stabilization, zoom, and 4K video fidelity', whyItMatters: 'Captures daily memories and creator video reliably across lighting conditions.' },
      { key: 'battery', label: 'Battery Life', weight: 8, higherIsBetter: true, description: 'Real-world screen-on endurance and fast-charging turnaround time', whyItMatters: 'Prevents mid-day charger anxiety during heavy 5G, navigation, and media use.' },
      { key: 'connectivity_5g', label: '5G Connectivity', weight: 6, higherIsBetter: true, description: 'Multi-band 5G SA/NSA modem support, Wi-Fi stability, and network efficiency', whyItMatters: 'Ensures consistent high-speed carrier coverage and future-ready network bands.' },
      { key: 'software_updates', label: 'Software Updates', weight: 7, higherIsBetter: true, description: 'Guaranteed OS & security patch years, UI cleanliness, and bloatware control', whyItMatters: 'Protects device security, resale value, and feature freshness over 3–7 years.' },
      { key: 'display', label: 'Display Quality', weight: 7, higherIsBetter: true, description: 'Panel contrast, outdoor peak brightness, LTPO refresh rate, and eye comfort', whyItMatters: 'Directly shapes reading, video streaming, and outdoor sunlight legibility.' },
      { key: 'value', label: 'Price & Value', weight: 8, higherIsBetter: true, description: 'Price-to-hardware ratio relative to stated budget and long-term ownership cost', whyItMatters: 'Balances upfront spend against delivered hardware, storage, and resale value.' },
    ],
  },
  laptop: {
    id: 'laptop',
    label: 'Laptops',
    keywords: [
      'laptop', 'macbook', 'thinkpad', 'xps', 'notebook', 'ultrabook', 'desktop pc',
      'gaming pc', 'windows laptop', 'windows 11', 'macos', '16gb ram', '32gb ram',
      'ssd', 'rtx gpu', 'laptop cpu', 'm3', 'm4', 'ryzen', 'intel core', 'workstation',
      'gaming laptop'
    ],
    defaultCriteria: [
      { key: 'performance', label: 'Processor', weight: 9, higherIsBetter: true, description: 'Single/multi-core CPU throughput and thermal efficiency under sustained load', whyItMatters: 'Controls build times, code compilation, multitasking, and productivity speed.' },
      { key: 'ram', label: 'RAM', weight: 8, higherIsBetter: true, description: 'Memory capacity, bandwidth, and upgradability for IDEs, containers & browsers', whyItMatters: 'Prevents slowdowns when running Docker, virtual machines, or heavy tabs.' },
      { key: 'storage', label: 'Storage', weight: 7, higherIsBetter: true, description: 'NVMe SSD speed, base capacity, and expansion options', whyItMatters: 'Affects OS responsiveness and room for large projects, media, or datasets.' },
      { key: 'battery', label: 'Battery Life', weight: 8, higherIsBetter: true, description: 'Real unplugged hours across coding, browsing, and video calls', whyItMatters: 'Essential for classes, travel, and working away from wall outlets.' },
      { key: 'gpu', label: 'GPU Performance', weight: 7, higherIsBetter: true, description: 'Integrated or discrete graphics acceleration for 3D, video, ML, or gaming', whyItMatters: 'Critical if your workload includes video editing, CAD, AI, or gaming.' },
      { key: 'portability', label: 'Build Quality', weight: 7, higherIsBetter: true, description: 'Chassis rigidity, keyboard/trackpad ergonomics, weight, and port selection', whyItMatters: 'Determines physical durability and daily typing/carrying comfort.' },
      { key: 'value', label: 'Price & Value', weight: 8, higherIsBetter: true, description: 'Upfront price, included RAM/SSD tier, warranty, and longevity', whyItMatters: 'Avoids overpaying for base configurations or expensive proprietary upgrades.' },
    ],
  },
  vehicle: {
    id: 'vehicle',
    label: 'Cars',
    keywords: [
      'car', 'cars', 'suv', 'sedan', 'hatchback', 'byd', 'rivian', 'tesla',
      'tata nexon', 'tata punch', 'tata harrier', 'tata safari', 'tata curvv', 'tata altroz',
      'nexon', 'curvv', 'mahindra', 'xuv', 'maruti', 'suzuki', 'hyundai',
      'creta', 'windsor', 'mg windsor', 'mg hector', 'mg astor', 'mg zs',
      'kia', 'honda city', 'toyota', 'ground clearance', '4-wheeler'
    ],
    defaultCriteria: [
      { key: 'efficiency', label: 'Mileage & Fuel Efficiency', weight: 8, higherIsBetter: true, description: 'Real-world km/l or EV km/kWh range and per-km running cost', whyItMatters: 'Directly governs monthly fuel/charging expenditure.' },
      { key: 'safety', label: 'Safety', weight: 9, higherIsBetter: true, description: 'NCAP crash-test rating, airbags, ESC, structural rigidity, and ADAS reliability', whyItMatters: 'Protects passengers during urban traffic and high-speed highway travel.' },
      { key: 'cost', label: 'Maintenance Cost', weight: 8, higherIsBetter: true, description: 'Scheduled service cost, spare parts availability, warranty, and purchase price', whyItMatters: 'Keeps 5-year ownership predictable without surprise repair bills.' },
      { key: 'performance', label: 'Performance', weight: 7, higherIsBetter: true, description: 'Engine/motor torque, highway overtaking confidence, and transmission smoothness', whyItMatters: 'Ensures effortless merging, hill climbs, and loaded highway cruising.' },
      { key: 'practicality', label: 'Comfort & Space', weight: 8, higherIsBetter: true, description: 'Suspension compliance, rear legroom, NVH quietness, and boot practicality', whyItMatters: 'Shapes fatigue levels on daily commutes and family road trips.' },
      { key: 'features', label: 'Features & Tech', weight: 6, higherIsBetter: true, description: 'Infotainment reliability, connected car tools, climate control, and visibility aids', whyItMatters: 'Adds everyday convenience and modern ergonomics.' },
      { key: 'reliability', label: 'Resale Value & Reliability', weight: 8, higherIsBetter: true, description: 'Service center reach, long-term dependability, and 5-year resale retention', whyItMatters: 'Preserves capital when upgrading and minimizes workshop downtime.' },
    ],
  },
  transportation: {
    id: 'transportation',
    label: 'Transportation & Two-Wheelers',
    keywords: [
      'bike', 'motorcycle', 'scooter', 'two-wheeler', 'two wheeler', 'royal enfield',
      'himalayan', 'ktm', 'ather', 'ola', 'chetak', 'tvs', 'bajaj', 'commute', 'metro',
      'bus', 'train', 'flight', 'transportation', 'transit', 'ebike', 'e-scooter', 'mileage'
    ],
    defaultCriteria: [
      { key: 'mileage', label: 'Mileage', weight: 8, higherIsBetter: true, description: 'Real-world distance per liter or per charge under city/highway traffic', whyItMatters: 'Determines refueling/recharging frequency on daily routes.' },
      { key: 'efficiency', label: 'Fuel Efficiency & Running Cost', weight: 9, higherIsBetter: true, description: 'Cost per km including fuel/electricity and battery replacement/efficiency', whyItMatters: 'Primary driver of recurring monthly commuting expense.' },
      { key: 'cost', label: 'Maintenance Cost', weight: 8, higherIsBetter: true, description: 'Routine servicing, consumables (tires, brakes, chain), and parts affordability', whyItMatters: 'Prevents high upkeep from erasing fuel savings.' },
      { key: 'safety', label: 'Safety', weight: 9, higherIsBetter: true, description: 'ABS/braking stability, chassis control, visibility, and weather handling', whyItMatters: 'Crucial in mixed urban traffic, wet roads, and emergency stops.' },
      { key: 'practicality', label: 'Comfort', weight: 7, higherIsBetter: true, description: 'Ergonomics, seat cushioning, suspension travel, and luggage practicality', whyItMatters: 'Reduces back and wrist fatigue during daily commutes.' },
      { key: 'reliability', label: 'Reliability', weight: 8, higherIsBetter: true, description: 'Mechanical/software dependability, service network, and breakdown resilience', whyItMatters: 'Ensures predictable daily availability without unexpected downtime.' },
      { key: 'resale', label: 'Resale Value', weight: 6, higherIsBetter: true, description: 'Secondary market demand and 3–5 year depreciation retention', whyItMatters: 'Lowers net total cost of ownership when upgrading later.' },
    ],
  },
  education: {
    id: 'education',
    label: 'Education & Degrees',
    keywords: [
      'university', 'college', 'degree', 'masters', 'mba', 'mca', 'bca', 'mtech', 'btech',
      'course', 'bootcamp', 'certification', 'syllabus', 'tuition', 'fees', 'placement',
      'iit', 'nit', 'iim', 'gate', 'cat', 'nimcet', 'tancet', 'pgdm', 'study', 'curriculum', 'education'
    ],
    defaultCriteria: [
      { key: 'financial', label: 'Course Fees & ROI', weight: 8, higherIsBetter: true, description: 'Total tuition + living expense versus expected starting compensation', whyItMatters: 'Measures debt burden and payback timeline after graduation.' },
      { key: 'placements', label: 'Placement Opportunities', weight: 9, higherIsBetter: true, description: 'Campus recruiting track record, median packages, and hiring diversity', whyItMatters: 'Directly affects transition speed into target full-time roles.' },
      { key: 'growth', label: 'Career Scope', weight: 8, higherIsBetter: true, description: 'Breadth of eligible roles (engineering, AI, product, consulting, research)', whyItMatters: 'Keeps long-term career paths flexible across market shifts.' },
      { key: 'duration', label: 'Course Duration', weight: 6, higherIsBetter: true, description: 'Time commitment (years/months) and opportunity cost of lost work time', whyItMatters: 'Balances depth of learning against faster workforce entry.' },
      { key: 'demand', label: 'Industry Demand', weight: 8, higherIsBetter: true, description: 'Current employer appetite and skill alignment in tech/business sectors', whyItMatters: 'Reduces post-graduation job search friction.' },
      { key: 'alignment', label: 'Future Opportunities', weight: 8, higherIsBetter: true, description: 'Long-term leadership/specialization runway and global mobility', whyItMatters: 'Ensures the credential compounds in value 5–10 years out.' },
    ],
  },
  career: {
    id: 'career',
    label: 'Career & Job Decisions',
    keywords: [
      'job', 'offer', 'job offer', 'startup offer', 'career', 'career paths', 'startup', 'corporate',
      'remote', 'salary', 'relocate', 'city', 'freelance', 'lpa', 'ctc', 'role', 'promotion',
      'switch', 'sde', 'bengaluru', 'bangalore', 'hyderabad', 'pune', 'mumbai', 'chennai', 'delhi', 'noida', 'gurgaon'
    ],
    defaultCriteria: [
      { key: 'financial', label: 'Salary Potential', weight: 8, higherIsBetter: true, description: 'Base pay, variable/equity upside, cost-of-living savings, and 5-year comp', whyItMatters: 'Drives immediate cash flow and long-term wealth building.' },
      { key: 'opportunities', label: 'Job Opportunities', weight: 8, higherIsBetter: true, description: 'Open role volume, hiring stability, and geographic/remote mobility', whyItMatters: 'Protects career resilience if a company restructures.' },
      { key: 'skills', label: 'Required Skills & Fit', weight: 8, higherIsBetter: true, description: 'Alignment with your existing strengths and realistic ramp-up effort', whyItMatters: 'Determines how quickly you can excel and stand out.' },
      { key: 'demand', label: 'Industry Demand', weight: 8, higherIsBetter: true, description: 'Secular sector growth and market demand for the track', whyItMatters: 'Ensures compounding leverage rather than shrinking niche exposure.' },
      { key: 'growth', label: 'Career Growth', weight: 9, higherIsBetter: true, description: 'Learning velocity, mentorship, title progression, and future optionality', whyItMatters: 'Compounds your market value over the next 3–5 years.' },
      { key: 'lifestyle', label: 'Work-Life Balance', weight: 8, higherIsBetter: true, description: 'Working hours, commute/flexibility, stress, and personal sustainability', whyItMatters: 'Prevents burnout and supports long-term consistency.' },
    ],
  },
  healthcare: {
    id: 'healthcare',
    label: 'Healthcare & Medical Options',
    keywords: [
      'health', 'healthcare', 'medical', 'medicine', 'treatment', 'therapy', 'hospital',
      'clinic', 'doctor', 'surgery', 'vaccine', 'supplement', 'vitamin', 'protein',
      'creatine', 'diet', 'nutrition', 'diabetes', 'medication', 'diagnosis', 'dental', 'physio'
    ],
    defaultCriteria: [
      { key: 'efficacy', label: 'Clinical Efficacy', weight: 9, higherIsBetter: true, description: 'Measured effectiveness in peer-reviewed trials and clinical guidelines', whyItMatters: 'Core measure of whether the option achieves the intended health outcome.' },
      { key: 'safety', label: 'Safety Profile', weight: 9, higherIsBetter: true, description: 'Regulatory approval, contraindications, and long-term safety record', whyItMatters: 'Minimizes preventable complications and drug/condition interactions.' },
      { key: 'risk', label: 'Side Effects & Risks', weight: 8, higherIsBetter: true, description: 'Frequency and severity of adverse effects or recovery burdens', whyItMatters: 'Helps weigh benefits against tolerability in daily life.' },
      { key: 'evidence', label: 'Evidence Strength', weight: 8, higherIsBetter: true, description: 'Quality of clinical trials, PubMed studies, and medical consensus', whyItMatters: 'Separates proven interventions from marketing claims.' },
      { key: 'accessibility', label: 'Accessibility & Convenience', weight: 6, higherIsBetter: true, description: 'Availability, dosing/visit schedule, and specialist access', whyItMatters: 'Improves real-world adherence over weeks or months.' },
      { key: 'cost', label: 'Treatment Cost', weight: 7, higherIsBetter: true, description: 'Out-of-pocket expense, recurring refills, and insurance coverage', whyItMatters: 'Ensures treatment remains financially sustainable.' },
    ],
  },
  insurance: {
    id: 'insurance',
    label: 'Insurance Policies',
    keywords: [
      'insurance', 'policy', 'health insurance', 'term plan', 'term insurance', 'life cover',
      'claim', 'settlement', 'premium', 'deductible', 'copay', 'cashless', 'lic', 'hdfc ergo',
      'niva bupa', 'star health', 'icici lombard', 'care health', 'car insurance'
    ],
    defaultCriteria: [
      { key: 'coverage', label: 'Coverage Breadth', weight: 9, higherIsBetter: true, description: 'Sum insured, room-rent limits, sub-limits, and restoration benefits', whyItMatters: 'Prevents unexpected out-of-pocket gaps during major claims.' },
      { key: 'safety', label: 'Claim Settlement Ratio', weight: 9, higherIsBetter: true, description: 'Incurred claim settlement track record and complaint ratio', whyItMatters: 'Measures reliability when your family actually needs a payout.' },
      { key: 'cost', label: 'Premium Cost', weight: 8, higherIsBetter: true, description: 'Annual premium competitiveness and renewal inflation predictability', whyItMatters: 'Ensures policy affordability over 10–30 years.' },
      { key: 'exclusions', label: 'Waiting Period & Exclusions', weight: 8, higherIsBetter: true, description: 'Pre-existing disease waiting period, co-pay clauses, and fine print', whyItMatters: 'Reduces surprise rejections in the first 1–4 policy years.' },
      { key: 'network', label: 'Cashless Network & Support', weight: 7, higherIsBetter: true, description: 'Partner hospital/garage reach and digital claim turnaround speed', whyItMatters: 'Minimizes cash crunch during emergencies.' },
      { key: 'flexibility', label: 'Policy Flexibility', weight: 6, higherIsBetter: true, description: 'Riders, no-claim bonus, portability, and top-up options', whyItMatters: 'Allows coverage to evolve as life responsibilities grow.' },
    ],
  },
  finance: {
    id: 'finance',
    label: 'Financial Products & Investing',
    keywords: [
      'zerodha', 'groww', 'upstox', 'angel one', 'kite', 'demat', 'broker', 'stock', 'stocks',
      'mutual fund', 'sip', 'fd', 'fixed deposit', 'gold', 'nifty', 'etf', 'credit card',
      'loan', 'emi', 'tax', 'sebi', 'amc', 'portfolio', 'investing', 'trading', 'mf', 'ppf', 'nps'
    ],
    defaultCriteria: [
      { key: 'cost', label: 'Fees, Brokerage & Charges', weight: 9, higherIsBetter: true, description: 'Account opening, AMC, brokerage, expense ratio, and hidden charges', whyItMatters: 'Small recurring fee differences compound heavily over multi-year portfolios.' },
      { key: 'returns', label: 'Expected Returns & Upside', weight: 8, higherIsBetter: true, description: 'Historical benchmark-adjusted return profile or reward value', whyItMatters: 'Governs long-term wealth compounding against inflation.' },
      { key: 'usability', label: 'App UX & Execution Speed', weight: 8, higherIsBetter: true, description: 'Order reliability, tax reporting clarity, and beginner friendliness', whyItMatters: 'Reduces friction and costly execution mistakes.' },
      { key: 'safety', label: 'Regulatory Trust & Risk Protection', weight: 9, higherIsBetter: true, description: 'SEBI/RBI compliance, capital protection, and institutional stability', whyItMatters: 'Protects principal and custody integrity.' },
      { key: 'flexibility', label: 'Liquidity & Product Range', weight: 7, higherIsBetter: true, description: 'Lock-in rules, withdrawal speed, and asset/product coverage', whyItMatters: 'Ensures access to funds when emergencies or goals arise.' },
    ],
  },
  cloud: {
    id: 'cloud',
    label: 'Cloud & Software Platforms',
    keywords: [
      'aws', 'azure', 'gcp', 'google cloud', 'cloud', 'kubernetes', 'serverless', 'saas',
      'database', 'postgres', 'mongodb', 'react', 'vue', 'nextjs', 'angular', 'framework',
      'api', 'hosting', 'vercel', 'supabase', 'firebase', 'devops', 'enterprise', 'latency'
    ],
    defaultCriteria: [
      { key: 'capability', label: 'Feature Breadth & Ecosystem', weight: 8, higherIsBetter: true, description: 'Service maturity, managed offerings, and integrations', whyItMatters: 'Determines how much infrastructure you can adopt without building from scratch.' },
      { key: 'performance', label: 'Performance & Reliability', weight: 9, higherIsBetter: true, description: 'SLA uptime, regional latency, scalability, and throughput', whyItMatters: 'Protects production availability and user response times.' },
      { key: 'dx', label: 'Developer Experience', weight: 8, higherIsBetter: true, description: 'Documentation quality, CLI/SDK ergonomics, and onboarding speed', whyItMatters: 'Directly controls engineering velocity and debugging speed.' },
      { key: 'cost', label: 'Cost Efficiency & Pricing', weight: 8, higherIsBetter: true, description: 'Pricing predictability, free tier, and egress/scaling cost', whyItMatters: 'Prevents runaway cloud bills as traffic scales.' },
      { key: 'security', label: 'Security & Compliance', weight: 7, higherIsBetter: true, description: 'IAM granularity, compliance certifications, and data governance', whyItMatters: 'Required for enterprise trust and regulatory compliance.' },
      { key: 'lockin', label: 'Flexibility & Low Lock-In', weight: 6, higherIsBetter: true, description: 'Open standards support and workload portability', whyItMatters: 'Preserves negotiating leverage and migration options.' },
    ],
  },
  audio: {
    id: 'audio',
    label: 'Audio & Headphones',
    keywords: [
      'headphone', 'headphones', 'earbuds', 'airpods', 'sony', 'bose', 'sennheiser',
      'anc', 'noise cancelling', 'sound', 'audio', 'bass', 'microphone', 'comfort', 'xm5', 'xm4'
    ],
    defaultCriteria: [
      { key: 'sound', label: 'Sound Quality', weight: 9, higherIsBetter: true, description: 'Clarity, frequency balance, codec support, and EQ flexibility', whyItMatters: 'Core listening satisfaction for music, podcasts, and calls.' },
      { key: 'anc', label: 'Noise Cancellation (ANC)', weight: 8, higherIsBetter: true, description: 'Active attenuation across flights, commute, and office chatter', whyItMatters: 'Protects focus and reduces listening volume in noisy environments.' },
      { key: 'comfort', label: 'Comfort & Ergonomics', weight: 8, higherIsBetter: true, description: 'Clamping force, earpad breathability, and weight distribution', whyItMatters: 'Essential for 2+ hour study, work, or travel sessions.' },
      { key: 'battery', label: 'Battery & Connectivity', weight: 7, higherIsBetter: true, description: 'Playback hours, multipoint Bluetooth switching, and USB-C charging', whyItMatters: 'Makes switching between laptop and phone effortless.' },
      { key: 'calls', label: 'Call Quality & Features', weight: 6, higherIsBetter: true, description: 'Microphone wind/noise isolation and transparency mode naturalness', whyItMatters: 'Matters heavily for daily meetings and outdoor calls.' },
      { key: 'value', label: 'Price & Build Value', weight: 7, higherIsBetter: true, description: 'Hinge durability, case quality, and price-to-performance ratio', whyItMatters: 'Ensures multi-year physical durability.' },
    ],
  },
  productivity: {
    id: 'productivity',
    label: 'AI Tools & Productivity Software',
    keywords: [
      'notion', 'obsidian', 'chatgpt', 'gemini', 'claude', 'copilot', 'perplexity', 'ai tool',
      'notes', 'workspace', 'markdown', 'second brain', 'subscription', 'llm', 'assistant'
    ],
    defaultCriteria: [
      { key: 'capability', label: 'AI & Core Capability', weight: 9, higherIsBetter: true, description: 'Feature depth, automation, and workflow intelligence', whyItMatters: 'Determines how much manual effort the tool eliminates.' },
      { key: 'usability', label: 'UX & Daily Speed', weight: 8, higherIsBetter: true, description: 'Launch speed, mobile/offline responsiveness, and learning curve', whyItMatters: 'Slow tools get abandoned during busy days.' },
      { key: 'cost', label: 'Subscription Value', weight: 8, higherIsBetter: true, description: 'Free tier generosity and recurring subscription cost', whyItMatters: 'Keeps monthly SaaS expenses justified.' },
      { key: 'privacy', label: 'Privacy & Data Ownership', weight: 7, higherIsBetter: true, description: 'Local-first storage, export formats, and encryption', whyItMatters: 'Ensures you never lose notes or lock data in proprietary formats.' },
      { key: 'ecosystem', label: 'Plugins & Integrations', weight: 7, higherIsBetter: true, description: 'Extensions, APIs, and cross-platform sync', whyItMatters: 'Connects cleanly with your existing workflow.' },
    ],
  },
  general: {
    id: 'general',
    label: 'General Multi-Criteria Decision',
    keywords: [],
    defaultCriteria: [
      { key: 'quality', label: 'Overall Quality & Capability', weight: 8, higherIsBetter: true, description: 'Core effectiveness and feature strength', whyItMatters: 'Measures how well each option fulfills its primary purpose.' },
      { key: 'performance', label: 'Real-World Performance', weight: 8, higherIsBetter: true, description: 'Consistency, speed, and practical dependability', whyItMatters: 'Reflects day-to-day execution rather than marketing claims.' },
      { key: 'usability', label: 'Usability & Fit', weight: 7, higherIsBetter: true, description: 'Ease of adoption and practical convenience', whyItMatters: 'Reduces friction and learning overhead.' },
      { key: 'value', label: 'Cost & Value for Money', weight: 8, higherIsBetter: true, description: 'Total cost relative to delivered benefits', whyItMatters: 'Protects budget efficiency over time.' },
      { key: 'risk', label: 'Risk & Long-Term Viability', weight: 7, higherIsBetter: true, description: 'Support longevity and downside resilience', whyItMatters: 'Minimizes regret if needs change later.' },
      { key: 'ratings', label: 'Verified Evidence & Consensus', weight: 6, higherIsBetter: true, description: 'Independent reviews, documentation, and user consensus', whyItMatters: 'Anchors scoring in external evidence.' },
    ],
  },
};

const INTENT_PATTERNS = [
  {
    intent: 'value_optimization',
    label: 'Best Value & Budget Optimization',
    patterns: ['budget', 'cheap', 'affordable', 'value', 'cost', 'worth', 'price', 'under', 'save', 'fees', 'premium'],
    boostCriteria: ['value', 'cost', 'financial', 'efficiency', 'mileage'],
  },
  {
    intent: 'performance_maximization',
    label: 'Peak Performance & Capability',
    patterns: ['best', 'pro', 'gaming', 'heavy', 'fast', 'power', 'flagship', 'top', 'performance', 'benchmark', 'gpu', 'efficacy'],
    boostCriteria: ['performance', 'capability', 'quality', 'growth', 'gpu', 'efficacy', 'placements'],
  },
  {
    intent: 'reliability_low_risk',
    label: 'Low-Risk & Long-Term Reliability',
    patterns: ['reliable', 'long-term', 'safe', 'safety', 'stable', 'durable', 'warranty', 'support', 'years', 'future-proof', 'claim'],
    boostCriteria: ['reliability', 'risk', 'safety', 'software_updates', 'security', 'evidence', 'resale'],
  },
  {
    intent: 'daily_usability',
    label: 'Everyday Usability & Experience',
    patterns: ['daily', 'travel', 'comfort', 'easy', 'portable', 'lightweight', 'battery', 'camera', 'commute', 'work-life', 'mileage'],
    boostCriteria: ['battery', 'camera', 'comfort', 'portability', 'usability', 'lifestyle', 'dx', 'practicality', 'mileage'],
  },
];

const CRITERION_SIGNAL_KEYWORDS = {
  camera: ['camera', 'photo', 'photography', 'video', 'zoom', 'portrait', 'selfie', 'low-light', 'vlog'],
  battery: ['battery', 'charging', 'charge', 'endurance', 'all-day', 'screen-on', 'mah'],
  connectivity_5g: ['5g', 'network', 'carrier', 'band', 'jio', 'airtel', 'wifi'],
  software_updates: ['update', 'updates', 'os', 'support', 'years', 'clean ui', 'bloatware', 'security patch'],
  performance: ['performance', 'speed', 'fast', 'gaming', 'cpu', 'processor', 'chip', 'multitask', 'render', 'benchmark', 'latency'],
  ram: ['ram', 'memory', '16gb', '32gb', 'multitasking', 'docker', 'vm'],
  storage: ['storage', 'ssd', 'nvme', '512gb', '1tb', 'space'],
  gpu: ['gpu', 'graphics', 'rtx', 'video editing', '3d', 'cad', 'rendering', 'ml'],
  display: ['display', 'screen', 'oled', 'amoled', '120hz', 'brightness', 'hdr', 'resolution'],
  value: ['price', 'budget', 'cheap', 'value', 'cost', 'affordable', 'expensive', 'money', 'worth'],
  cost: ['price', 'budget', 'cheap', 'value', 'cost', 'affordable', 'expensive', 'pricing', 'free tier', 'maintenance', 'premium'],
  mileage: ['mileage', 'km/l', 'kmpl', 'range', 'fuel', 'petrol', 'diesel'],
  efficiency: ['efficiency', 'mileage', 'fuel', 'electric', 'ev', 'running cost', 'range'],
  resale: ['resale', 'depreciation', 'value retention'],
  portability: ['light', 'lightweight', 'compact', 'portable', 'travel', 'thin', 'weight', 'build'],
  sound: ['sound', 'audio', 'music', 'bass', 'clarity', 'audiophile'],
  anc: ['anc', 'noise', 'quiet', 'flight', 'commute', 'office'],
  safety: ['safety', 'crash', 'ncap', 'adas', 'abs', 'side effects', 'claim'],
  practicality: ['comfort', 'space', 'family', 'seat', 'commute', 'ride'],
  growth: ['growth', 'learning', 'career', 'upside', 'promotion', 'skills', 'opportunity', 'scope'],
  placements: ['placement', 'placements', 'package', 'job', 'recruit', 'ctc', 'lpa'],
  duration: ['duration', 'years', 'months', 'fast', 'time'],
  demand: ['demand', 'market', 'hiring', 'industry', 'jobs'],
  financial: ['salary', 'pay', 'compensation', 'equity', 'roi', 'cost', 'tuition', 'fees', 'debt'],
  lifestyle: ['balance', 'remote', 'stress', 'flexibility', 'hours', 'commute', 'wellbeing'],
  security: ['security', 'compliance', 'gdpr', 'soc2', 'privacy', 'encryption'],
  dx: ['developer', 'easy', 'docs', 'typescript', 'dx', 'setup', 'simple'],
  efficacy: ['effective', 'efficacy', 'cure', 'result', 'outcome', 'symptom'],
  evidence: ['study', 'research', 'trial', 'evidence', 'pubmed', 'proven'],
  coverage: ['coverage', 'sum insured', 'cashless', 'hospital', 'claim'],
  acid: ['acid', 'transaction', 'consistency', 'relational', 'integrity', 'financial', 'banking', 'strict'],
  querying: ['query', 'join', 'joins', 'sql', 'index', 'aggregation', 'analytics', 'search'],
  scaling: ['scale', 'scaling', 'throughput', 'high-write', 'telemetry', 'iot', 'sharding', 'concurrent', 'traffic'],
  schema: ['schema', 'json', 'flexible', 'unstructured', 'document', 'migration', 'polymorphic'],
  ecosystem: ['ecosystem', 'plugins', 'integrations', 'libraries', 'packages', 'extensions', 'apple', 'apps'],
  lockin: ['lock-in', 'open source', 'open-source', 'export', 'markdown', 'portable', 'migration'],
  returns: ['returns', 'cashback', 'reward', 'rewards', 'interest', 'yield', 'sip', 'fd'],
  experience: ['experience', 'scenery', 'culture', 'food', 'sightseeing', 'nightlife', 'adventure'],
  ergonomics: ['ergonomic', 'comfort', 'wrist', 'posture', 'silent', 'quiet', 'eye strain'],
  sustainability: ['consistent', 'habit', 'sustainable', 'daily', 'routine', 'long-term'],
};

const SUBDOMAIN_PROFILES = [
  {
    id: 'database',
    parentDomain: 'cloud',
    label: 'Databases & Data Stores',
    keywords: [
      'postgres', 'postgresql', 'mysql', 'mariadb', 'sqlite', 'mongodb', 'mongo', 'redis',
      'cassandra', 'dynamodb', 'cockroachdb', 'supabase', 'clickhouse', 'sql', 'nosql',
      'acid', 'sharding', 'telemetry', 'time-series', 'vector db', 'database', 'queries', 'joins',
    ],
    criteria: [
      { key: 'acid', label: 'ACID & Data Integrity', weight: 9, higherIsBetter: true, description: 'Transactional guarantees, relational constraints, and crash safety', whyItMatters: 'Prevents silent data corruption and race conditions under concurrent writes.' },
      { key: 'querying', label: 'Query & Indexing Power', weight: 8, higherIsBetter: true, description: 'Complex joins, aggregations, JSONB/full-text indexes, and optimizer maturity', whyItMatters: 'Determines how cleanly your app retrieves and aggregates real-world data.' },
      { key: 'scaling', label: 'Write Throughput & Scaling', weight: 8, higherIsBetter: true, description: 'Sustained ingestion speed, horizontal sharding, and replication ergonomics', whyItMatters: 'Critical when traffic spikes or high-volume telemetry writes grow.' },
      { key: 'schema', label: 'Schema Flexibility & Evolution', weight: 7, higherIsBetter: true, description: 'Zero-downtime migrations vs schemaless document/nested JSON adaptability', whyItMatters: 'Controls iteration speed when data models evolve rapidly.' },
      { key: 'dx', label: 'Ecosystem & Driver Tooling', weight: 7, higherIsBetter: true, description: 'ORM support, backup/monitoring tools, and community troubleshooting', whyItMatters: 'Speeds up onboarding and daily debugging.' },
      { key: 'cost', label: 'Ops Overhead & Hosting Cost', weight: 8, higherIsBetter: true, description: 'Memory/CPU footprint, managed pricing, and DBA maintenance burden', whyItMatters: 'Determines cloud bill predictability and DevOps maintenance time.' },
    ],
  },
  {
    id: 'framework',
    parentDomain: 'cloud',
    label: 'Web & App Frameworks',
    keywords: [
      'react', 'vue', 'angular', 'svelte', 'sveltekit', 'nextjs', 'next.js', 'nuxt', 'astro',
      'remix', 'express', 'fastify', 'nestjs', 'django', 'fastapi', 'flask', 'spring', 'laravel',
      'flutter', 'react native', 'tailwind', 'typescript', 'frontend', 'backend', 'ssr', 'spa',
    ],
    criteria: [
      { key: 'dx', label: 'Developer Ergonomics & Learning Curve', weight: 8, higherIsBetter: true, description: 'Boilerplate, TypeScript support, debugging clarity, and iteration speed', whyItMatters: 'Directly controls how fast your team ships features and fixes bugs.' },
      { key: 'performance', label: 'Runtime Speed & Bundle Footprint', weight: 8, higherIsBetter: true, description: 'Initial load time, hydration/API throughput, and memory efficiency', whyItMatters: 'Shapes user-perceived speed on mobile networks and server costs.' },
      { key: 'ecosystem', label: 'Library Ecosystem & Plugins', weight: 8, higherIsBetter: true, description: 'UI kits, auth/DB integrations, and battle-tested third-party packages', whyItMatters: 'Prevents reinventing authentication, forms, tables, and charts.' },
      { key: 'capability', label: 'SSR, Routing & Architecture Fit', weight: 8, higherIsBetter: true, description: 'Server rendering, SEO readiness, state management, and API patterns', whyItMatters: 'Determines structural fit for your target app complexity.' },
      { key: 'demand', label: 'Hiring Pool & Long-Term Support', weight: 7, higherIsBetter: true, description: 'Release cadence, backward compatibility, and developer talent availability', whyItMatters: 'Reduces maintenance and hiring risk over multi-year projects.' },
    ],
  },
  {
    id: 'ecommerce_platform',
    parentDomain: 'cloud',
    label: 'E-Commerce & Store Platforms',
    keywords: [
      'shopify', 'woocommerce', 'magento', 'bigcommerce', 'wix', 'squarespace', 'etsy',
      'ecommerce', 'online store', 'checkout', 'payment gateway', 'inventory', 'shipping', 'handmade',
    ],
    criteria: [
      { key: 'cost', label: 'Transaction Fees & Total Monthly Cost', weight: 9, higherIsBetter: true, description: 'Subscription tiers, payment fees, essential paid apps, and hosting cost', whyItMatters: 'Protects per-order profit margins at your store volume.' },
      { key: 'dx', label: 'Store Setup & Daily Management', weight: 8, higherIsBetter: true, description: 'Catalog updates, order fulfillment, shipping labels, and no-code maintenance', whyItMatters: 'Saves hours weekly on inventory and order operations.' },
      { key: 'capability', label: 'Customizability & Storefront SEO', weight: 8, higherIsBetter: true, description: 'Theme control, product variants, blogging/SEO flexibility, and multi-currency', whyItMatters: 'Drives organic discovery and brand differentiation.' },
      { key: 'ecosystem', label: 'Apps, Payments & Shipping Integrations', weight: 7, higherIsBetter: true, description: 'Local UPI/gateway connectors, tax compliance, and courier plugins', whyItMatters: 'Ensures smooth checkout and fulfillment in your target market.' },
      { key: 'lockin', label: 'Data Ownership & Portability', weight: 7, higherIsBetter: true, description: 'Freedom from vendor fee hikes and ability to migrate customer/order data', whyItMatters: 'Preserves leverage as your business scales.' },
    ],
  },
  {
    id: 'credit_card',
    parentDomain: 'finance',
    label: 'Credit Cards & Rewards',
    keywords: ['credit card', 'cashback', 'reward points', 'lounge', 'forex', 'annual fee', 'hdfc regalia', 'sbi cashback', 'amex', 'axis ace', 'millennia'],
    criteria: [
      { key: 'returns', label: 'Effective Reward / Cashback Rate', weight: 9, higherIsBetter: true, description: 'Net % return on your actual spend categories (online, dining, travel, UPI)', whyItMatters: 'Determines real annual money saved after exclusions and caps.' },
      { key: 'cost', label: 'Annual Fee & Waiver Threshold', weight: 8, higherIsBetter: true, description: 'Joining/renewal fee, spend-based waiver target, and forex markup', whyItMatters: 'Prevents annual fees from eating up earned rewards.' },
      { key: 'flexibility', label: 'Redemption Value & Lounge Perks', weight: 8, higherIsBetter: true, description: 'Statement credit vs flight transfer partners, lounge caps, and ease of redemption', whyItMatters: 'Ensures points translate cleanly into perks you actually use.' },
      { key: 'usability', label: 'Merchant Acceptance & App UX', weight: 7, higherIsBetter: true, description: 'UPI/international acceptance, instant alerts, and customer support resolution', whyItMatters: 'Avoids declined payments and billing disputes.' },
    ],
  },
];

const QUERY_TOPIC_PROFILES = [
  {
    id: 'coffee_brewing',
    label: 'Coffee & Home Brewing Gear',
    keywords: ['coffee', 'espresso', 'nespresso', 'french press', 'aeropress', 'pour over', 'moka pot', 'grinder', 'latte', 'cappuccino', 'caffeine', 'brew'],
    criteria: [
      { key: 'quality', label: 'Cup Quality, Flavor & Crema', weight: 9, higherIsBetter: true, description: 'Extraction richness, body, temperature stability, and espresso/milk texture', whyItMatters: 'Defines how satisfying your daily cup tastes.' },
      { key: 'usability', label: 'Daily Prep & Cleanup Time', weight: 8, higherIsBetter: true, description: 'Morning workflow speed, descaling/washing effort, and learning curve', whyItMatters: 'Determines whether you enjoy using it on rushed weekdays.' },
      { key: 'cost', label: 'Per-Cup Cost & Upfront Price', weight: 8, higherIsBetter: true, description: 'Hardware cost plus ongoing pods vs fresh beans expense over 1–3 years', whyItMatters: 'Pods cost 4–6x more per cup than ground beans over a year.' },
      { key: 'flexibility', label: 'Drink Versatility & Roast Freedom', weight: 7, higherIsBetter: true, description: 'Ability to brew black coffee, milk lattes, iced coffee, and local roaster beans', whyItMatters: 'Prevents flavor boredom or brand lock-in.' },
      { key: 'reliability', label: 'Build Durability & Zero Lock-In', weight: 7, higherIsBetter: true, description: 'Repairability, plastic vs glass/steel longevity, and parts availability', whyItMatters: 'Avoids landfill waste and broken proprietary machines.' },
    ],
  },
  {
    id: 'travel_destination',
    label: 'Travel, Destinations & Accommodation',
    keywords: ['trip', 'travel', 'vacation', 'holiday', 'hotel', 'airbnb', 'hostel', 'resort', 'goa', 'manali', 'kerala', 'bali', 'europe', 'japan', 'backpacking', 'itinerary'],
    criteria: [
      { key: 'cost', label: 'Total Trip Budget & Value', weight: 8, higherIsBetter: true, description: 'Flights/transit, stay, food, and hidden local expenses', whyItMatters: 'Keeps total spend aligned with your comfort budget.' },
      { key: 'experience', label: 'Experiences, Culture & Scenery', weight: 9, higherIsBetter: true, description: 'Activities, sightseeing diversity, food, and memorable appeal', whyItMatters: 'Delivers the core memories you are traveling for.' },
      { key: 'practicality', label: 'Convenience, Safety & Weather Fit', weight: 8, higherIsBetter: true, description: 'Transit ease, seasonal weather, walkability, and personal safety', whyItMatters: 'Prevents logistics friction or monsoon/heat disruptions.' },
      { key: 'lifestyle', label: 'Pace, Crowd Level & Relaxation', weight: 7, higherIsBetter: true, description: 'Crowd density, family/solo suitability, and schedule flexibility', whyItMatters: 'Matches your preferred balance of adventure vs rest.' },
    ],
  },
  {
    id: 'peripherals_setup',
    label: 'Keyboards, Monitors & Desk Hardware',
    keywords: ['keyboard', 'mechanical', 'mouse', 'monitor', 'ultrawide', '4k monitor', 'chair', 'ergonomic', 'webcam', 'mic', 'microphone', 'tablet', 'ipad', 'kindle'],
    criteria: [
      { key: 'ergonomics', label: 'Daily Comfort & Ergonomics', weight: 9, higherIsBetter: true, description: 'Posture/wrist feel, eye strain, noise level, and multi-hour comfort', whyItMatters: 'Directly affects fatigue across 6–10 hour work or study days.' },
      { key: 'performance', label: 'Accuracy, Latency & Responsiveness', weight: 8, higherIsBetter: true, description: 'Color accuracy/refresh rate, switch feel, or sensor precision', whyItMatters: 'Shapes productivity precision and gaming responsiveness.' },
      { key: 'capability', label: 'Connectivity & Feature Set', weight: 7, higherIsBetter: true, description: 'USB-C hub/PD, multi-device wireless switching, and OS compatibility', whyItMatters: 'Reduces desk cable clutter and OS friction.' },
      { key: 'value', label: 'Price & Long-Term Durability', weight: 8, higherIsBetter: true, description: 'Build materials, warranty support, and price-to-spec value', whyItMatters: 'Quality desk gear lasts 4–8 years reliably.' },
    ],
  },
  {
    id: 'diet_fitness',
    label: 'Fitness, Training & Nutrition',
    keywords: ['gym', 'workout', 'running', 'yoga', 'pilates', 'calisthenics', 'swimming', 'cycling', 'keto', 'vegan', 'mediterranean', 'intermittent fasting', 'crossfit'],
    criteria: [
      { key: 'efficacy', label: 'Goal Effectiveness (Strength / Fat Loss / Endurance)', weight: 9, higherIsBetter: true, description: 'Measurable results toward your fitness or metabolic goal', whyItMatters: 'Determines whether your weekly effort produces results.' },
      { key: 'sustainability', label: 'Long-Term Adherence & Enjoyment', weight: 9, higherIsBetter: true, description: 'How realistic it is to maintain consistently over 6+ months', whyItMatters: 'Consistency beats short-lived intense routines.' },
      { key: 'safety', label: 'Joint Safety & Nutritional Adequacy', weight: 8, higherIsBetter: true, description: 'Injury risk, recovery load, and micronutrient completeness', whyItMatters: 'Prevents burnout, strains, or nutritional gaps.' },
      { key: 'cost', label: 'Cost, Time & Equipment Access', weight: 7, higherIsBetter: true, description: 'Membership/food cost, daily time, and gear needed', whyItMatters: 'Removes practical barriers that break habits.' },
    ],
  },
  {
    id: 'real_estate',
    label: 'Real Estate, Cities & Housing',
    keywords: ['apartment', 'flat', 'villa', 'plot', 'house', 'rent', 'renting', 'buy house', 'buying house', 'bhk', '2bhk', '3bhk', 'real estate', 'pg', 'hostel', 'city', 'relocate', 'neighborhood', 'locality', 'gated community'],
    criteria: [
      { key: 'cost', label: 'Total Ownership / Rental Cost & EMI', weight: 9, higherIsBetter: true, description: 'Monthly rent or EMI, down payment, maintenance fees, and registration charges', whyItMatters: 'Keeps monthly housing commitment comfortably within your budget.' },
      { key: 'location', label: 'Commute, Connectivity & Amenities', weight: 9, higherIsBetter: true, description: 'Proximity to workplace, schools, hospitals, public transit, and daily essentials', whyItMatters: 'Saves hours of weekly commute and improves everyday quality of life.' },
      { key: 'livability', label: 'Space, Safety & Livability', weight: 8, higherIsBetter: true, description: 'Floor area, ventilation, neighborhood safety, water/power supply, and noise levels', whyItMatters: 'Directly shapes daily comfort, safety, and suitability for family living.' },
      { key: 'appreciation', label: 'Long-Term Appreciation & Flexibility', weight: 7.5, higherIsBetter: true, description: 'Resale/rental yield potential versus freedom to relocate or upgrade', whyItMatters: 'Protects financial liquidity and future mobility if plans change.' },
    ],
  },
  {
    id: 'food_diet',
    label: 'Food, Cooking & Daily Diet',
    keywords: ['rice', 'brown rice', 'white rice', 'wheat', 'oats', 'millets', 'foxtail millets', 'fiber', 'digestion', 'tea', 'green tea', 'protein', 'whey', 'plant protein', 'vegetarian', 'meal', 'breakfast', 'snack', 'organic', 'sugar', 'jaggery', 'honey', 'olive oil', 'ghee', 'cooking', 'staple'],
    criteria: [
      { key: 'nutrition', label: 'Nutritional Value & Macros', weight: 9, higherIsBetter: true, description: 'Protein, fiber, micronutrients, glycemic impact, and overall health benefit', whyItMatters: 'Determines long-term energy, digestion, and nutrition density.' },
      { key: 'taste', label: 'Taste, Versatility & Digestibility', weight: 8, higherIsBetter: true, description: 'Flavor profile, cooking flexibility, and how easily it fits everyday meals', whyItMatters: 'Healthy food only works long term if you actually enjoy eating it.' },
      { key: 'cost', label: 'Cost per Serving & Availability', weight: 7, higherIsBetter: true, description: 'Price per unit, local grocery availability, and shelf life', whyItMatters: 'Keeps your daily diet sustainable without budget strain.' },
      { key: 'safety', label: 'Ingredients Purity & Side-Effect Risk', weight: 8, higherIsBetter: true, description: 'Added sugar, preservatives, allergens, and suitability for daily intake', whyItMatters: 'Avoids hidden additives, blood sugar spikes, or intolerances.' },
    ],
  },
  {
    id: 'home_appliances',
    label: 'Home & Kitchen Appliances',
    keywords: ['air fryer', 'microwave', 'otg', 'oven', 'ac', 'air conditioner', 'cooler', 'fridge', 'refrigerator', 'washing machine', 'geyser', 'water purifier', 'ro purifier', 'induction', 'gas stove', 'inverter', 'ups', 'tv', 'television', 'mixer', 'chimney'],
    criteria: [
      { key: 'performance', label: 'Core Functional Output & Speed', weight: 9, higherIsBetter: true, description: 'Cooling, heating, or cleaning efficiency and real everyday household performance', whyItMatters: 'Determines how reliably the appliance handles daily chores.' },
      { key: 'efficiency', label: 'Power Consumption & Running Cost', weight: 8.5, higherIsBetter: true, description: 'Electricity usage, energy star rating, water wastage, and monthly utility impact', whyItMatters: 'High efficiency saves substantial electricity and water bills over 5–10 years.' },
      { key: 'reliability', label: 'Build Quality, Service & Warranty', weight: 8, higherIsBetter: true, description: 'Motor/compressor durability, local service center availability, and spare part cost', whyItMatters: 'Minimizes breakdowns and expensive repair delays.' },
      { key: 'cost', label: 'Purchase Price & Capacity Value', weight: 7.5, higherIsBetter: true, description: 'Upfront price relative to family size capacity and practical features', whyItMatters: 'Ensures you pay only for capacity and features your home actually needs.' },
    ],
  },
  {
    id: 'business_marketing',
    label: 'Business, Startups & Marketing',
    keywords: ['business', 'startup', 'agency', 'freelance', 'dropshipping', 'marketing', 'google ads', 'meta ads', 'instagram ads', 'facebook ads', 'seo', 'franchise', 'retail', 'shop', 'b2b', 'b2c', 'ecommerce'],
    criteria: [
      { key: 'roi', label: 'ROI & Customer Acquisition Efficiency', weight: 9, higherIsBetter: true, description: 'Expected revenue return, lead quality, and cost per acquired customer', whyItMatters: 'Separates profitable growth channels from high-burn experiments.' },
      { key: 'capital', label: 'Startup Capital & Operating Burn', weight: 8.5, higherIsBetter: true, description: 'Initial investment needed, monthly fixed overhead, and break-even timeline', whyItMatters: 'Protects runway and reduces cash-flow stress early on.' },
      { key: 'scalability', label: 'Scalability & Market Demand', weight: 8, higherIsBetter: true, description: 'Audience reach, repeatability, and ability to grow without linear effort', whyItMatters: 'Determines upside potential once the model is validated.' },
      { key: 'risk', label: 'Execution Complexity & Downside Risk', weight: 7.5, higherIsBetter: true, description: 'Competition intensity, operational overhead, and platform dependency', whyItMatters: 'Prevents overcommitting to crowded or fragile strategies.' },
    ],
  },
  {
    id: 'agriculture',
    label: 'Agriculture & Farming',
    keywords: ['farming', 'organic farming', 'hydroponics', 'drip irrigation', 'sprinkler', 'crop', 'fertilizer', 'compost', 'vermicompost', 'paddy', 'greenhouse', 'polyhouse', 'tractor', 'soil'],
    criteria: [
      { key: 'yield', label: 'Crop Yield & Output Quality', weight: 9, higherIsBetter: true, description: 'Expected harvest volume per acre or unit and market grade of produce', whyItMatters: 'Directly determines gross farm revenue per season.' },
      { key: 'cost', label: 'Setup Cost & Input Expenses', weight: 8.5, higherIsBetter: true, description: 'Initial infrastructure spend, water/power usage, seeds, and recurring input costs', whyItMatters: 'Determines payback period and working capital needed per cycle.' },
      { key: 'sustainability', label: 'Soil Health & Resource Efficiency', weight: 8, higherIsBetter: true, description: 'Water conservation, soil regeneration, and chemical load over multiple cycles', whyItMatters: 'Preserves long-term productivity and lowers water/fertilizer dependence.' },
      { key: 'risk', label: 'Climate Resilience & Pest Risk', weight: 7.5, higherIsBetter: true, description: 'Vulnerability to weather swings, disease, labor shortages, and price volatility', whyItMatters: 'Protects harvest stability across unpredictable seasons.' },
    ],
  },
];

function containsTerm(haystack, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

function toTitleCase(str = '') {
  return String(str || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Classifies the decision category, granular sub-domain, and user intent from tokens + alternatives.
 */
export function recognizeIntent({ cleanedDescription, cleanedPreferences, entities, tokens }) {
  const haystack = `${cleanedDescription} ${cleanedPreferences} ${entities.alternatives.join(' ')}`.toLowerCase();

  let bestDomain = DOMAIN_PROFILES.general;
  let bestScore = 0;
  const domainMatches = {};

  for (const [domainKey, profile] of Object.entries(DOMAIN_PROFILES)) {
    if (domainKey === 'general') continue;
    let hits = 0;
    const matchedTerms = [];
    for (const kw of profile.keywords) {
      if (containsTerm(haystack, kw)) {
        hits += kw.includes(' ') ? 2.2 : 1;
        matchedTerms.push(kw);
      }
    }
    domainMatches[domainKey] = { hits, matchedTerms };
    if (hits > bestScore) {
      bestScore = hits;
      bestDomain = profile;
    }
  }

  // Detect granular sub-domain profile (e.g., Databases vs Frameworks vs Credit Cards)
  let detectedSubDomain = null;
  let bestSubHits = 0;
  for (const sub of SUBDOMAIN_PROFILES) {
    let subHits = 0;
    const subTerms = [];
    for (const kw of sub.keywords) {
      if (containsTerm(haystack, kw)) {
        subHits += kw.includes(' ') ? 2.2 : 1;
        subTerms.push(kw);
      }
    }
    if (subHits > bestSubHits && subHits >= 1.5) {
      bestSubHits = subHits;
      detectedSubDomain = { ...sub, matchedTerms: subTerms };
    }
  }
  if (detectedSubDomain && bestScore === 0) {
    bestDomain = DOMAIN_PROFILES[detectedSubDomain.parentDomain] || bestDomain;
    bestScore = bestSubHits;
  }

  // Detect specialized query topic profiles (housing, food, appliances, farming, business, fitness, etc.)
  // Whenever a topic profile matches more strongly than a loose broad-domain hit, prioritize it.
  let detectedTopicProfile = null;
  let topicBest = 0;
  let candidateTopic = null;
  for (const tp of QUERY_TOPIC_PROFILES) {
    const tpHits = tp.keywords.reduce((acc, kw) => {
      if (!containsTerm(haystack, kw)) return acc;
      return acc + (kw.includes(' ') ? 2 : 1);
    }, 0);
    if (tpHits > topicBest) {
      topicBest = tpHits;
      candidateTopic = tp;
    }
  }
  if (candidateTopic && (bestDomain.id === 'general' || topicBest > bestScore || (bestScore <= 1.2 && topicBest >= 1))) {
    detectedTopicProfile = candidateTopic;
    bestDomain = DOMAIN_PROFILES.general;
    bestScore = Math.max(bestScore, topicBest);
  }

  let detectedIntent = {
    intent: 'balanced_evaluation',
    label: 'Balanced Multi-Criteria Trade-Off',
    confidence: 0.72,
    boostCriteria: [],
    matchedSignals: [],
  };

  let maxIntentHits = 0;
  for (const candidate of INTENT_PATTERNS) {
    const matched = candidate.patterns.filter((p) => containsTerm(haystack, p));
    if (matched.length > maxIntentHits) {
      maxIntentHits = matched.length;
      detectedIntent = {
        intent: candidate.intent,
        label: candidate.label,
        confidence: Math.min(0.96, 0.72 + matched.length * 0.06),
        boostCriteria: candidate.boostCriteria,
        matchedSignals: matched,
      };
    }
  }

  if (entities.budget && !detectedIntent.boostCriteria.includes('value')) {
    detectedIntent.boostCriteria = [...detectedIntent.boostCriteria, 'value', 'cost', 'financial'];
  }

  return {
    domain: bestDomain.id,
    domainLabel: detectedSubDomain?.label || detectedTopicProfile?.label || bestDomain.label,
    subDomain: detectedSubDomain?.id || detectedTopicProfile?.id || null,
    subDomainCriteria: detectedSubDomain?.criteria || detectedTopicProfile?.criteria || null,
    domainConfidence: bestScore > 0 ? Math.min(0.98, 0.65 + bestScore * 0.07) : 0.6,
    matchedDomainTerms: detectedSubDomain?.matchedTerms || domainMatches[bestDomain.id]?.matchedTerms || [],
    intent: detectedIntent.intent,
    intentLabel: detectedIntent.label,
    intentConfidence: detectedIntent.confidence,
    matchedIntentSignals: detectedIntent.matchedSignals,
    boostCriteria: detectedIntent.boostCriteria,
    tokenCountAnalyzed: tokens.meaningfulCount,
  };
}

/**
 * Dynamically derives concrete, query-bound evaluation metrics when an unlisted topic falls in 'general'.
 */
function buildDynamicGeneralCriteria(text, tokens = [], entities = {}) {
  const alts = entities?.alternatives || [];
  const useCases = entities?.useCasePhrases || [];
  const constraints = entities?.constraints || [];
  const primaryUse = useCases[0] ? toTitleCase(useCases[0]).slice(0, 32) : '';

  const base = [
    {
      key: 'fit_use_case',
      label: primaryUse ? `Suitability for ${primaryUse}` : 'Core Purpose & Use-Case Fit',
      weight: primaryUse ? 9 : 8,
      higherIsBetter: true,
      description: primaryUse
        ? `How effectively each option delivers on "${useCases[0]}"`
        : `Core capability for ${alts.join(' vs ') || 'your target goal'}`,
      whyItMatters: primaryUse
        ? `Directly measures real performance on your stated goal (${useCases[0]}).`
        : 'Measures how well each option fulfills the actual problem you described.',
    },
    {
      key: 'performance',
      label: /\b(scalable|scale|speed|fast|latency|throughput)\b/i.test(text)
        ? 'Scalability, Speed & Latency'
        : 'Real-World Execution & Consistency',
      weight: /\b(scalable|scale|speed|fast|latency|throughput)\b/i.test(text) ? 9 : 8,
      higherIsBetter: true,
      description: 'Consistent day-to-day performance and throughput without bottlenecks',
      whyItMatters: 'Separates dependable real-world behavior from headline marketing claims.',
    },
    {
      key: 'usability',
      label: /\b(beginner|easy|simple|setup|cleanup|learning|time)\b/i.test(text)
        ? 'Ease of Use & Daily Convenience'
        : 'Practical Fit & Everyday Convenience',
      weight: /\b(beginner|easy|simple|setup|cleanup|learning|time)\b/i.test(text) ? 8.5 : 7,
      higherIsBetter: true,
      description: 'Daily friction, practical effort, maintenance, and convenience',
      whyItMatters: 'High daily friction causes people to abandon even capable options.',
    },
    {
      key: 'value',
      label: entities?.budget
        ? `Total Cost vs ${entities.budget.raw} Budget`
        : 'Total Cost & Ongoing Value',
      weight: entities?.budget ? 9 : 8,
      higherIsBetter: true,
      description: entities?.budget
        ? `Upfront and ongoing cost measured against your ${entities.budget.raw} limit`
        : 'Upfront price, recurring fees, consumables, and long-term value',
      whyItMatters: entities?.budget
        ? `Ensures the recommendation stays practical within ${entities.budget.raw}.`
        : 'Balances upfront spend against recurring upkeep costs.',
    },
    {
      key: 'risk',
      label:
        constraints.length > 0
          ? `Risk & Constraint Fit (No ${toTitleCase(constraints[0])})`
          : /\b(privacy|security|compliance|safe|reliability|durable)\b/i.test(text)
          ? 'Safety, Privacy & Durability'
          : 'Downside Risk & Practical Trade-Offs',
      weight: constraints.length > 0 || /\b(privacy|security|compliance|safe|durable)\b/i.test(text) ? 8.5 : 7,
      higherIsBetter: true,
      description:
        constraints.length > 0
          ? `Avoidance of unwanted tradeoffs (${constraints.join(', ')}) and hidden drawbacks`
          : 'Downside risks, hidden commitments, and long-term sustainability',
      whyItMatters:
        constraints.length > 0
          ? `Protects your explicit constraint to avoid ${constraints.join(', ')}.`
          : 'Protects against early obsolescence or costly switching later.',
    },
  ];

  // Add a 6th topic-derived metric if a distinct domain keyword appears in tokens
  const aspectHint = (tokens || []).find(
    (t) => t.length >= 5 && !/^(compare|option|better|between|under|prefer|budget|looking|should|which|about|using)$/.test(t)
  );
  if (aspectHint && !base.some((c) => c.label.toLowerCase().includes(aspectHint))) {
    base.push({
      key: 'evidence',
      label: `${toTitleCase(aspectHint)} Quality & Evidence`,
      weight: 7,
      higherIsBetter: true,
      description: `Verified specifications, independent benchmarks, and consensus around ${aspectHint}`,
      whyItMatters: `Ties scoring directly to "${aspectHint}" mentioned in your prompt rather than guesswork.`,
    });
  }

  return base;
}

/**
 * Extracts category-specific evaluation criteria, justified weights, and explicit assumptions.
 */
export function extractCriteria({
  intentResult,
  customCriteria,
  cleanedDescription,
  cleanedPreferences,
  entities,
  tokens,
}) {
  const statedAssumptions = [];

  if (Array.isArray(customCriteria) && customCriteria.length >= 2) {
    const sanitized = customCriteria
      .filter((c) => c && c.label && String(c.label).trim().length > 0)
      .map((c, idx) => {
        const w = clampWeight(Number(c.weight) || 5);
        return {
          key: c.key || slugify(c.label) || `criterion_${idx + 1}`,
          label: String(c.label).trim(),
          weight: w,
          higherIsBetter: c.higherIsBetter !== false,
          description: c.description || 'User-defined evaluation criterion',
          whyItMatters: c.whyItMatters || `Explicitly selected by you as a key decision factor.`,
          weightReason: `User-specified priority weight (${w}/10).`,
          source: 'user_defined',
        };
      });

    if (sanitized.length >= 2) {
      return {
        mode: 'custom',
        criteria: sanitized,
        nlpAdjustments: [],
        statedAssumptions: ['Weights reflect your manually configured custom criteria sliders.'],
      };
    }
  }

  const text = `${cleanedDescription} ${cleanedPreferences}`.toLowerCase().trim();
  const hasUserPreferences = Boolean(cleanedPreferences?.trim()) || Boolean(cleanedDescription?.trim());
  if (!cleanedPreferences?.trim()) {
    statedAssumptions.push(
      `No explicit priorities were provided; balanced category weights for ${intentResult.domainLabel} were applied (adjust sliders anytime).`
    );
  }
  if (!entities?.budget) {
    statedAssumptions.push(
      'No budget ceiling was specified; price/cost criteria were weighted for general value rather than a strict price cap.'
    );
  }

  const baseList =
    Array.isArray(intentResult.subDomainCriteria) && intentResult.subDomainCriteria.length > 0
      ? intentResult.subDomainCriteria
      : intentResult.domain === 'general'
      ? buildDynamicGeneralCriteria(text, tokens?.meaningfulTokens, entities)
      : (DOMAIN_PROFILES[intentResult.domain] || DOMAIN_PROFILES.general).defaultCriteria;

  const nlpAdjustments = [];
  const altsLabel = entities?.alternatives?.length ? entities.alternatives.join(' vs ') : 'these options';
  const primaryUseCase = entities?.useCasePhrases?.[0] || '';

  const criteria = baseList.map((base) => {
    let weight = base.weight;
    const reasons = [];

    if (intentResult.boostCriteria.includes(base.key)) {
      weight += 1.5;
      reasons.push(`boosted for ${intentResult.intentLabel}`);
    }

    if (entities?.budget && ['value', 'cost', 'financial'].includes(base.key)) {
      weight += 1.0;
      reasons.push(`elevated by your ${entities.budget.raw} budget`);
    }

    const keywords = CRITERION_SIGNAL_KEYWORDS[base.key] || [base.key];
    const matched = keywords.filter((kw) => containsTerm(text, kw));
    if (matched.length > 0) {
      const boost = Math.min(2.5, 1 + matched.length * 0.6);
      weight += boost;
      reasons.push(`prioritized via "${matched.slice(0, 2).join(', ')}" in your query`);
    }

    const finalWeight = clampWeight(Math.round(weight * 10) / 10);
    if (reasons.length > 0) {
      nlpAdjustments.push({
        criterion: base.label,
        baseWeight: base.weight,
        adjustedWeight: finalWeight,
        reason: reasons.join('; '),
      });
    }

    const weightReason =
      reasons.length > 0
        ? `Weighted ${finalWeight}/10 (base ${base.weight}) — ${reasons.join('; ')}.`
        : hasUserPreferences
        ? `Weighted ${finalWeight}/10 for ${altsLabel}${primaryUseCase ? ` (${primaryUseCase})` : ''}.`
        : `Assigned baseline ${finalWeight}/10 for ${intentResult.domainLabel} (no explicit preference stated).`;

    const contextWhyItMatters = primaryUseCase
      ? `${base.whyItMatters || base.description} Especially relevant for ${primaryUseCase} across ${altsLabel}.`
      : base.whyItMatters || base.description;

    return {
      ...base,
      weight: finalWeight,
      whyItMatters: contextWhyItMatters,
      weightReason,
      source: reasons.length > 0 ? 'nlp_inferred' : 'domain_default',
    };
  });

  return {
    mode: 'ai_extracted',
    criteria,
    nlpAdjustments,
    statedAssumptions,
  };
}

export function processNLP(inputResult, customCriteria = null) {
  const intentResult = recognizeIntent(inputResult);
  const criteriaResult = extractCriteria({
    intentResult,
    customCriteria,
    cleanedDescription: inputResult.cleanedDescription,
    cleanedPreferences: inputResult.cleanedPreferences,
    entities: inputResult.entities,
    tokens: inputResult.tokens,
  });

  return {
    intent: intentResult,
    criteria: criteriaResult.criteria,
    criteriaMode: criteriaResult.mode,
    nlpAdjustments: criteriaResult.nlpAdjustments,
    statedAssumptions: criteriaResult.statedAssumptions,
  };
}

function clampWeight(w) {
  return Math.max(1, Math.min(10, Number.isFinite(w) ? w : 5));
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}
