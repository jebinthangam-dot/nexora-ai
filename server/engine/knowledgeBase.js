/**
 * Curated Multi-Domain Knowledge Base (India Edition — INR ₹ Pricing & Indian Market Context)
 * Covers flagship & value smartphones, laptops, Indian EVs/SUVs, cloud platforms (India regions), and ANC headphones.
 */

export const KNOWLEDGE_BASE = [
  // ==================== SMARTPHONES (INDIA) ====================
  {
    id: 'iphone-16-pro',
    domain: 'smartphone',
    aliases: ['iphone 16 pro', 'apple iphone 16 pro', 'iphone 16 pro max', 'iphone16pro'],
    name: 'Apple iPhone 16 Pro',
    category: 'Flagship Smartphone (India)',
    summary: 'Titanium flagship powered by the A18 Pro chip with a 48MP Fusion camera system, 5x tetraprism telephoto, UPI/Apple ecosystem polish, and iOS 18.',
    priceEstimate: '₹1,19,900',
    priceNumeric: 119900,
    userRating: 4.7,
    reviewCount: '18,400+ verified reviews',
    specs: {
      Processor: 'Apple A18 Pro (3nm, 6-core GPU)',
      Display: '6.3" Super Retina XDR LTPO OLED, 120Hz, 2000 nits',
      Camera: '48MP Main + 48MP Ultrawide + 12MP 5x Telephoto',
      Video: '4K 120fps Dolby Vision ProRes',
      Battery: '3,582 mAh (~27h video playback), 25W MagSafe / USB-C',
      Storage: '128GB / 256GB / 512GB / 1TB NVMe',
      'India 5G & SIM': 'Jio & Airtel True 5G (Dual eSIM + Nano SIM)',
      Software: 'iOS 18 (5–6+ years major updates)',
    },
    scores: { performance: 96, camera: 94, battery: 84, display: 92, value: 68, ecosystem: 95 },
    pros: [
      'Industry-leading single-core efficiency and sustained 4K120 Dolby Vision video recording',
      'Consistent color science across all three lenses and top resale value in India',
      'Full Jio/Airtel 5G band coverage and seamless Continuity with Mac/iPad/AirPods',
    ],
    cons: [
      'Steep ₹1,19,900 India starting price for 128GB base storage (no charger in box)',
      'Wired and wireless charging speeds trail OnePlus/iQOO Indian flagships',
      'Restrictive iOS customization and higher AppleCare+/repair costs in India',
    ],
    risks: [
      'High out-of-warranty screen/back-glass repair cost and proprietary ecosystem lock-in',
      'Higher import/GST pricing premium compared to domestic Android rivals',
    ],
    benefits: [
      'Predictable long-term OS support and strong resale value on Cashify/exchange',
      'Best-in-class mobile videography for creators and reels',
    ],
    bestFor: 'Creators, mobile videographers, and Apple ecosystem users prioritizing resale & longevity',
  },
  {
    id: 'galaxy-s25-ultra',
    domain: 'smartphone',
    aliases: ['samsung galaxy s25 ultra', 'galaxy s25 ultra', 's25 ultra', 'samsung s25 ultra', 'galaxy s24 ultra', 's24 ultra'],
    name: 'Samsung Galaxy S25 Ultra',
    category: 'Flagship Smartphone (India)',
    summary: 'Productivity flagship featuring Snapdragon 8 Elite, 6.9" anti-reflective QHD+ AMOLED, 200MP quad-camera array, built-in S Pen, and wide Samsung India service reach.',
    priceEstimate: '₹1,29,999',
    priceNumeric: 129999,
    userRating: 4.7,
    reviewCount: '14,200+ verified reviews',
    specs: {
      Processor: 'Snapdragon 8 Elite for Galaxy (3nm)',
      Display: '6.9" Dynamic AMOLED 2X QHD+, 120Hz, 2600 nits, Gorilla Armor 2',
      Camera: '200MP Main + 50MP Ultrawide + 10MP 3x + 50MP 5x Telephoto',
      Video: '8K 30fps / 4K 120fps Log Video',
      Battery: '5,000 mAh, 45W wired fast charge, 15W Qi2 Ready',
      Storage: '256GB / 512GB / 1TB UFS 4.0',
      'India 5G & Service': 'Jio/Airtel 5G + Pan-India Samsung Care+ network',
      Software: 'Android 15 / One UI 7 (7 years OS & security updates)',
    },
    scores: { performance: 95, camera: 93, battery: 91, display: 97, value: 69, ecosystem: 91 },
    pros: [
      'Anti-reflective 6.9" QHD+ screen ideal for harsh Indian sunlight + built-in S Pen',
      'Versatile 3x + 5x optical zoom and 7 years of guaranteed OS upgrades',
      'Strong Pan-India service center network and frequent HDFC/ICICI instant bank discounts',
    ],
    cons: [
      'High ₹1,29,999 launch price and bulky 6.9" footprint for one-handed commuting',
      '45W charging (charger sold separately) lags 100W–120W OnePlus/iQOO rivals',
      'Occasional indoor motion blur on fast-moving subjects',
    ],
    risks: [
      'Large chassis dimensions and weight without a slim grip',
      'Noticeable retail price drops within 4–6 months after launch unless using launch trade-in deals',
    ],
    benefits: [
      'All-in-one productivity powerhouse with S Pen, Samsung Wallet (UPI/Tap & Pay), and DeX',
      'Easiest Pan-India authorized repair and parts availability',
    ],
    bestFor: 'Power users, zoom photographers, and professionals wanting maximum screen & S Pen utility',
  },
  {
    id: 'pixel-9-pro',
    domain: 'smartphone',
    aliases: ['google pixel 9 pro', 'pixel 9 pro', 'pixel 9 pro xl', 'pixel 9', 'google pixel 9'],
    name: 'Google Pixel 9 Pro',
    category: 'AI-First Flagship Smartphone (India)',
    summary: 'Google’s computational photography & Gemini AI flagship with Super Actua LTPO OLED display, clean Pixel Android UI, and 7 years of Feature Drops.',
    priceEstimate: '₹1,09,999',
    priceNumeric: 109999,
    userRating: 4.5,
    reviewCount: '7,800+ verified reviews',
    specs: {
      Processor: 'Google Tensor G4 + Titan M2 security',
      Display: '6.3" Super Actua LTPO OLED, 120Hz, 3000 nits',
      Camera: '50MP Main + 48MP Ultrawide + 48MP 5x Telephoto',
      Video: '4K 60fps + Cloud Video Boost',
      Battery: '4,700 mAh, 27W wired / 21W wireless',
      Storage: '256GB UFS 3.1 (India base variant)',
      'India 5G & Service': 'Jio/Airtel 5G; F1 Info Solutions & Google India service centers',
      Software: 'Android 15 (7 years OS, Pixel Drops & security)',
    },
    scores: { performance: 80, camera: 95, battery: 82, display: 93, value: 74, ecosystem: 89 },
    pros: [
      'Best-in-class still photography, HDR portraits, and Gemini AI editing tools',
      'Zero bloatware Android experience with day-one updates and 256GB India base storage',
      'Bright 3000-nit compact 6.3" form factor with ultrasonic fingerprint scanner',
    ],
    cons: [
      'Tensor G4 runs warmer in Indian summer temperatures during BGMI/heavy gaming',
      '27W wired charging is slow compared to Chinese/OnePlus flagships',
      'Smaller walk-in authorized service footprint outside Tier-1 Indian cities',
    ],
    risks: [
      'Thermal throttling in warm climates and lower sustained gaming FPS over 3+ years',
      'Fewer offline service centers in Tier-2/3 cities compared to Samsung/OnePlus',
    ],
    benefits: [
      'Effortless point-and-shoot photography and cleanest software experience',
      '7 years of OS & Gemini feature drops',
    ],
    bestFor: 'Photography lovers and clean-Android purists in Tier-1 cities',
  },
  {
    id: 'oneplus-13',
    domain: 'smartphone',
    aliases: ['oneplus 13', 'oneplus 12', 'oneplus13'],
    name: 'OnePlus 13',
    category: 'Performance Value Flagship (India)',
    summary: 'India’s value flagship packing Snapdragon 8 Elite, 6,000 mAh silicon-carbon battery, 100W SuperVOOC charger in the box, and Hasselblad triple 50MP cameras.',
    priceEstimate: '₹69,999',
    priceNumeric: 69999,
    userRating: 4.7,
    reviewCount: '16,500+ Indian verified reviews',
    specs: {
      Processor: 'Snapdragon 8 Elite (3nm)',
      Display: '6.82" BOE X2 QHD+ LTPO AMOLED, 120Hz, 4500 nits peak',
      Camera: '50MP Main + 50MP Ultrawide + 50MP 3x Periscope (Hasselblad)',
      Video: '4K 60fps Dolby Vision',
      Battery: '6,000 mAh Silicon-Carbon, 100W wired IN BOX (36 min full) / 50W wireless',
      Storage: '256GB / 512GB UFS 4.0 (12GB/16GB RAM)',
      'India Extras': 'IP68/IP69, Lifetime Green-Line Screen Warranty (India), 100W Charger Included',
      Software: 'OxygenOS 15 (4 years OS / 6 years security)',
    },
    scores: { performance: 95, camera: 87, battery: 98, display: 94, value: 95, ecosystem: 84 },
    pros: [
      'Massive ₹50,000–₹60,000 price advantage over iPhone 16 Pro & S25 Ultra with flagship Snapdragon 8 Elite',
      '6,000 mAh battery + 100W charger included in the box + Aqua Touch for Indian monsoon use',
      'OnePlus India Lifetime Display Warranty against green-line issues & wide service network',
    ],
    cons: [
      '4 years of major OS updates vs 7 years on Samsung/Pixel',
      '5x+ zoom clarity and ProRes video trail iPhone 16 Pro and S25 Ultra',
    ],
    risks: [
      'Shorter OS upgrade window if keeping the device beyond 4–5 years',
      'Lower 3-year resale percentage compared to Apple iPhones in India',
    ],
    benefits: [
      'Unbeatable price-to-performance and battery endurance in the ₹65k–₹75k bracket',
      'Zero hidden accessory cost (100W SuperVOOC adapter included)',
    ],
    bestFor: 'Indian power users, mobile gamers, and smart buyers wanting flagship speed under ₹75,000',
  },
  {
    id: 'iqoo-13',
    domain: 'smartphone',
    aliases: ['iqoo 13', 'iqoo13', 'iqoo 12'],
    name: 'iQOO 13 5G',
    category: 'Gaming & Performance Flagship (India)',
    summary: 'Ultra-aggressive performance flagship with Snapdragon 8 Elite, Q2 dedicated gaming chip, 6,000 mAh battery, and 120W FlashCharge at ₹54,999.',
    priceEstimate: '₹54,999',
    priceNumeric: 54999,
    userRating: 4.6,
    reviewCount: '9,200+ Amazon.in reviews',
    specs: {
      Processor: 'Snapdragon 8 Elite + iQOO Q2 Supercomputing Chip',
      Display: '6.82" 2K 144Hz LTPO AMOLED (Q10)',
      Camera: '50MP Sony IMX921 Main + 50MP Ultrawide + 50MP 2x Telephoto',
      Battery: '6,000 mAh, 120W FlashCharge (100% in ~30 mins, charger in box)',
      Storage: '256GB / 512GB UFS 4.0 (12GB/16GB RAM)',
      'India Service': 'Backed by Vivo India Pan-India service network',
      Software: 'Funtouch OS 15 (4 years OS / 5 years security)',
    },
    scores: { performance: 97, camera: 80, battery: 97, display: 93, value: 97, ecosystem: 78 },
    pros: [
      'Cheapest Snapdragon 8 Elite flagship in India (₹54,999) with 144Hz 2K display',
      '120W FlashCharge + 6,000 mAh battery + vapor chamber cooling built for BGMI/CODM',
      'Backed by Vivo’s extensive Indian offline service center network',
    ],
    cons: [
      'Funtouch OS includes pre-installed hot apps/notifications unless disabled during setup',
      '2x telephoto lacks 3x/5x periscope zoom versatility of OnePlus 13 or S25 Ultra',
    ],
    risks: [
      'UI polish and bloatware cleanup needed out of the box',
      'No wireless charging support',
    ],
    benefits: [
      'Maximum gaming FPS and battery speed per rupee spent in India',
      'Aggressive Amazon.in & ICICI/HDFC bank card offers',
    ],
    bestFor: 'BGMI/esports gamers and performance-first buyers on a ₹50k–₹60k budget',
  },

  // ==================== LAPTOPS (INDIA) ====================
  {
    id: 'macbook-pro-m4',
    domain: 'laptop',
    aliases: ['macbook pro m4', 'macbook pro 14 m4', 'macbook pro', 'apple macbook pro'],
    name: 'Apple MacBook Pro 14" (M4)',
    category: 'Creator & Developer Workstation (India)',
    summary: 'Precision aluminum workstation with Apple Silicon M4, Liquid Retina XDR mini-LED display, and up to 24-hour battery — built for uninterrupted coding even during power cuts.',
    priceEstimate: '₹1,69,900',
    priceNumeric: 169900,
    userRating: 4.8,
    reviewCount: '11,200+ reviews',
    specs: {
      Processor: 'Apple M4 (10-core CPU, 10-core GPU, 16-core Neural Engine)',
      Memory: '16GB Unified Memory / 512GB SSD',
      Display: '14.2" Liquid Retina XDR mini-LED (120Hz ProMotion, 1600 nits)',
      Battery: 'Up to 24 hours video / ~16 hours real-world coding',
      Ports: '3x Thunderbolt 4, HDMI 2.1, SDXC card slot, MagSafe 3',
      Weight: '1.55 kg',
    },
    scores: { performance: 94, battery: 98, portability: 88, display: 96, value: 74, ecosystem: 94 },
    pros: [
      'Unrivaled battery runtime and silent operation during full-stack dev & Docker workloads',
      'Reference-grade 120Hz mini-LED XDR display and studio speakers',
      'High corporate/startup adoption and strong India resale value (plus student UniDays discounts)',
    ],
    cons: [
      'High ₹1,69,900 India MRP; RAM & SSD cannot be upgraded later',
      'Limited native AAA PC gaming and CUDA GPU support',
    ],
    risks: [
      '16GB base RAM may feel tight for local LLM/heavy Docker setups over 4–5 years',
      'macOS incompatibility with Windows-only Indian banking/engineering legacy tools',
    ],
    benefits: [
      'Full performance unplugged — ideal for commuting and cafes',
      'Exceptional 5-year build durability',
    ],
    bestFor: 'Software engineers, founders, and video editors wanting peak battery & XDR display',
  },
  {
    id: 'macbook-air-m3',
    domain: 'laptop',
    aliases: ['macbook air m3', 'macbook air', 'apple macbook air', 'm3 macbook air'],
    name: 'Apple MacBook Air 13" (M3, 16GB)',
    category: 'Student & Developer Ultrabook (India)',
    summary: 'Fanless featherweight 1.24 kg ultrabook now with 16GB RAM base, offering ~15h battery life and high value via Indian education & bank card offers.',
    priceEstimate: '₹1,14,900',
    priceNumeric: 114900,
    userRating: 4.8,
    reviewCount: '14,800+ reviews',
    specs: {
      Processor: 'Apple M3 (8-core CPU, 8/10-core GPU)',
      Memory: '16GB Unified Memory / 256GB or 512GB SSD',
      Display: '13.6" Liquid Retina IPS (500 nits, P3)',
      Battery: 'Up to 18 hours (~14 hours real-world coding/study)',
      Weight: '1.24 kg (fanless silent design)',
    },
    scores: { performance: 87, battery: 95, portability: 96, display: 88, value: 89, ecosystem: 94 },
    pros: [
      '₹55,000 cheaper than MacBook Pro M4 while sharing 16GB RAM and all-day battery',
      'Completely silent fanless 1.24 kg chassis for college & metro commutes',
      'Frequently discounted below ₹99,900 with HDFC/student offers in India',
    ],
    cons: [
      '60Hz IPS display (no 120Hz ProMotion or HDMI/SD card ports)',
      'Sustained heavy 4K rendering throttles slightly without an active cooling fan',
    ],
    risks: [
      '256GB entry SSD fills up quickly with Xcode/Android Studio/Docker',
      'No native CUDA or AAA Windows gaming support',
    ],
    benefits: [
      'Sweet-spot laptop for Indian B.Tech/CS students, PMs, and web developers',
      'Zero thermal fan dust intake in Indian conditions',
    ],
    bestFor: 'Indian students, startup developers, and frequent flyers under ₹1.15 Lakh',
  },
  {
    id: 'dell-xps-14',
    domain: 'laptop',
    aliases: ['dell xps 14', 'dell xps 15', 'dell xps 13', 'dell xps', 'xps 15', 'xps 14'],
    name: 'Dell XPS 14 OLED',
    category: 'Premium Windows Ultrabook (India)',
    summary: 'CNC-machined Windows laptop with Intel Core Ultra processors, optional RTX dedicated GPU, and 3.2K InfinityEdge OLED touchscreen.',
    priceEstimate: '₹1,59,990',
    priceNumeric: 159990,
    userRating: 4.3,
    reviewCount: '5,400+ reviews',
    specs: {
      Processor: 'Intel Core Ultra 7 155H (optional RTX 4050 GPU)',
      Memory: '16GB–32GB LPDDR5x / upgradable SSD',
      Display: '14.5" 3.2K OLED Touch (120Hz, 100% DCI-P3)',
      Battery: '69.5Wh (~10–11 hours light productivity)',
      Ports: '3x Thunderbolt 4, microSD, USB-C adapter included',
      Weight: '1.68 kg',
    },
    scores: { performance: 85, battery: 74, portability: 84, display: 93, value: 76, ecosystem: 82 },
    pros: [
      'Vivid 3.2K OLED touch display with optional NVIDIA RTX GPU for Windows/CUDA',
      'Upgradable M.2 NVMe SSD and broad Dell India onsite ProSupport coverage',
      'Full Windows & WSL2/Linux software compatibility',
    ],
    cons: [
      'Touch capacitive function row and invisible trackpad divide typists',
      'Shorter unplugged battery life and warmer chassis under load than Apple M3/M4',
    ],
    risks: [
      'OLED battery drain with bright white apps and thermal fan noise in warm rooms',
      'Requires USB-C dongles for HDMI/USB-A',
    ],
    benefits: [
      'Windows enterprise/engineering compatibility + NVIDIA RTX option',
      'Strong Dell India onsite warranty network',
    ],
    bestFor: 'Windows power users, designers, and engineers needing NVIDIA RTX or Windows CAD',
  },
  {
    id: 'thinkpad-x1-carbon',
    domain: 'laptop',
    aliases: ['thinkpad x1 carbon', 'lenovo thinkpad x1 carbon', 'thinkpad', 'x1 carbon'],
    name: 'Lenovo ThinkPad X1 Carbon (Gen 12)',
    category: 'Enterprise Business Ultrabook (India)',
    summary: 'Featherweight 1.09 kg carbon-fiber business flagship renowned for its tactile keyboard, MIL-STD durability, and legacy ports without dongles.',
    priceEstimate: '₹1,54,990',
    priceNumeric: 154990,
    userRating: 4.6,
    reviewCount: '7,100+ reviews',
    specs: {
      Processor: 'Intel Core Ultra 7 (vPro enterprise option)',
      Memory: '16GB–32GB LPDDR5x, Gen4 NVMe SSD',
      Display: '14" 2.8K OLED or Anti-Glare IPS (120Hz)',
      Battery: '57Wh (~12–14 hours productivity)',
      Ports: '2x Thunderbolt 4, 2x USB-A, HDMI 2.1, Audio jack',
      Weight: '1.09 kg',
    },
    scores: { performance: 82, battery: 82, portability: 97, display: 87, value: 78, ecosystem: 88 },
    pros: [
      'Ultra-light 1.09 kg build with 2x USB-A + HDMI 2.1 + 2x Thunderbolt 4 (zero dongles)',
      'Gold-standard keyboard ergonomics and first-class Linux/Ubuntu support',
      'MIL-STD-810H durability suited for rough Indian travel & monsoon humidity',
    ],
    cons: [
      'Integrated graphics only — not meant for 3D rendering or gaming',
      'Webcam and speakers trail MacBook Pro M4',
    ],
    risks: [
      'Soldered RAM on thin models requires choosing 16GB/32GB upfront',
      'High MRP unless purchased with Lenovo India corporate/student coupons',
    ],
    benefits: [
      'Zero-dongle projector/office connectivity and unmatched typing comfort',
      'Proven enterprise reliability and Lenovo India Premier Support',
    ],
    bestFor: 'Consultants, Linux developers, and business travelers across India',
  },

  // ==================== INDIAN VEHICLES & EVs ====================
  {
    id: 'tata-nexon-ev',
    domain: 'vehicle',
    aliases: ['tata nexon ev', 'nexon ev', 'tata nexon.ev', 'nexon.ev', 'nexon ev 45'],
    name: 'Tata Nexon.ev (45 kWh Long Range)',
    category: 'Compact Electric SUV (India)',
    summary: 'India’s best-selling electric SUV with 5-star Bharat NCAP safety, 489 km ARAI range (~350 km real-world), 205mm ground clearance, and Vehicle-to-Load (V2L).',
    priceEstimate: '₹16.49 Lakh (Ex-showroom)',
    priceNumeric: 1649000,
    userRating: 4.6,
    reviewCount: '11,400+ Indian owner reviews',
    specs: {
      'Battery & Range': '45 kWh LFP Prismatic, ~350–380 km real-world Indian range',
      'Charging': 'DC Fast Charge 10–80% in ~40 mins; 7.2 kW AC home box',
      'Safety Rating': '5-Star Bharat NCAP (6 Airbags, ESP, 360° camera)',
      'Ground Clearance': '190–205 mm (Built for Indian speed breakers & monsoons)',
      'Running Cost': '~₹1.10 / km (vs ~₹7–₹8/km petrol)',
      'Features': '12.3" Harman screen, Arcade.ev, ventilated seats, V2L/V2V',
    },
    scores: { efficiency: 91, performance: 84, safety: 96, practicality: 86, cost: 90, reliability: 84 },
    pros: [
      '5-Star Bharat NCAP safety + high ground clearance built for Indian roads & waterlogging',
      'Largest EV service & Tata Power EZ Charge highway footprint in India (~₹1.1/km running cost)',
      '8-year / 1.6 lakh km battery warranty with LFP chemistry suited for Indian summer heat',
    ],
    cons: [
      'Rear middle seat width and boot space (350L) feel tighter than MG Windsor / Creta',
      'Occasional infotainment software glitches reported in early batches',
    ],
    risks: [
      'Fast-charging wait times on peak weekend highway corridors outside metro routes',
      'Tata EV service center wait times vary by city',
    ],
    benefits: [
      'Huge fuel savings (~₹1+ lakh/year for 1,200 km/month city drivers)',
      'Proven Indian highway charging compatibility and strong resale demand',
    ],
    bestFor: 'Indian urban families wanting a proven, 5-star safe daily commuter + weekend highway EV',
  },
  {
    id: 'mg-windsor-ev',
    domain: 'vehicle',
    aliases: ['mg windsor ev', 'windsor ev', 'mg windsor', 'windsor'],
    name: 'MG Windsor EV (38 kWh)',
    category: 'Lounge CUV Electric Vehicle (India)',
    summary: 'Spacious Indian EV crossover offering rear "Aero Lounge" 135° reclining seats, 15.6" touchscreen, panoramic glass roof, and BaaS battery-rental pricing option.',
    priceEstimate: '₹13.99 Lakh (Full) / ₹9.99L + BaaS',
    priceNumeric: 1399000,
    userRating: 4.5,
    reviewCount: '4,800+ Indian buyer reviews',
    specs: {
      'Battery & Range': '38 kWh LFP, 332 km ARAI (~265–285 km real-world)',
      'Charging': '45 kW DC Fast Charge (0–80% in ~55 mins)',
      'Cabin & Boot': '135° reclining Aero Lounge rear seats, huge 604L boot',
      'Ground Clearance': '186 mm',
      'Running Cost': '~₹1.05 / km (or ₹3.5/km under BaaS rental)',
      'Features': '15.6" GrandView screen, Infinity View glass roof, lifetime battery warranty (1st owner)',
    },
    scores: { efficiency: 82, performance: 80, safety: 85, practicality: 96, cost: 93, reliability: 83 },
    pros: [
      'Unmatched rear-seat legroom (135° recline) and massive 604L boot at ₹13.99L',
      'Lowest entry price via optional Battery-as-a-Service (₹9.99L + ₹3.5/km)',
      'Lifetime battery warranty for first private owner in India',
    ],
    cons: [
      'Real-world 265–285 km highway range requires more frequent charging stops than Nexon 45',
      'Almost all controls (mirrors, AC, lights) are buried inside the touchscreen',
    ],
    risks: [
      'Touch-only AC/mirror ergonomics can distract drivers in chaotic Indian traffic',
      'Glass roof heat absorption during 45°C Indian summers without extra sunshade',
    ],
    benefits: [
      'Best chauffeur-driven / family cabin space per rupee in the ₹14–16 Lakh EV segment',
      'Low upfront purchase barrier with lifetime battery coverage',
    ],
    bestFor: 'City families & chauffeur-driven buyers prioritizing rear-seat comfort and budget value',
  },
  {
    id: 'hyundai-creta',
    domain: 'vehicle',
    aliases: ['hyundai creta', 'creta', 'creta petrol', 'creta diesel', 'creta 2024', 'creta 2025'],
    name: 'Hyundai Creta (SX Petrol / Diesel)',
    category: 'Mid-Size SUV (India)',
    summary: 'India’s benchmark mid-size ICE SUV offering zero range anxiety, refined 1.5L Petrol/Diesel/Turbo engines, Level-2 ADAS, and unmatched Pan-India service network.',
    priceEstimate: '₹15.27 Lakh (Ex-showroom SX)',
    priceNumeric: 1527000,
    userRating: 4.6,
    reviewCount: '28,000+ Indian owner reviews',
    specs: {
      'Engine & Mileage': '1.5L MPi Petrol (~17.4 km/l) or 1.5L CRDi Diesel (~21.8 km/l)',
      'Refuel Time': '3 minutes at any petrol pump across India (Zero range anxiety)',
      'Safety': '6 Airbags, Level-2 ADAS (SX(O)), 360° camera, ESC',
      'Ground Clearance': '190 mm',
      'Running Cost': '~₹5.5–₹7.5 / km (fuel + periodic service)',
      'Features': 'Dual 10.25" panoramic displays, ventilated seats, Bose audio',
    },
    scores: { efficiency: 76, performance: 86, safety: 87, practicality: 92, cost: 74, reliability: 94 },
    pros: [
      'Zero highway range anxiety — 3-minute refueling anywhere in India including remote hills',
      'Class-leading interior refinement, smooth IVT/AT gearboxes, and Pan-India Hyundai service',
      'Highest 5-year resale value in the Indian mid-size SUV segment',
    ],
    cons: [
      '5–6x higher per-km running cost compared to Nexon.ev / Windsor EV in daily city traffic',
      'Higher road tax/RTO registration fees compared to EV state subsidies',
    ],
    risks: [
      'Rising petrol/diesel fuel expenses for high-mileage daily commuters (>1,200 km/month)',
      'Diesel DPF/BS6 regeneration considerations if driven only in slow city traffic',
    ],
    benefits: [
      'Effortless multi-state road trips without charging station planning',
      'Proven long-term mechanical reliability and fast spare-parts availability',
    ],
    bestFor: 'Frequent highway travelers and buyers without home EV charging access',
  },

  // ==================== CLOUD PLATFORMS (INDIA REGIONS) ====================
  {
    id: 'aws',
    domain: 'cloud',
    aliases: ['aws', 'amazon web services', 'amazon aws', 'aws mumbai'],
    name: 'Amazon Web Services (AWS)',
    category: 'Enterprise Cloud (Mumbai & Hyderabad Regions)',
    summary: 'India’s most widely adopted cloud with ap-south-1 (Mumbai) & ap-south-2 (Hyderabad) regions, RBI/DPDP compliance readiness, and INR billing support.',
    priceEstimate: 'Pay-as-you-go (Free tier 12 mo + GST)',
    priceNumeric: 7000,
    userRating: 4.5,
    reviewCount: '25,000+ enterprise reviews',
    specs: {
      'India Regions': 'ap-south-1 (Mumbai, 3 AZs) & ap-south-2 (Hyderabad, 3 AZs)',
      Services: '200+ (EC2, Lambda, S3, RDS, Bedrock, EKS)',
      Compliance: 'RBI Data Localization, MeitY Empaneled, DPDP Act ready',
      Billing: 'AWS India (AISPL) INR billing with GST invoice',
    },
    scores: { capability: 98, performance: 95, dx: 74, cost: 72, security: 96, lockin: 68 },
    pros: [
      'Two full 3-AZ Indian regions (Mumbai + Hyderabad) for RBI-compliant disaster recovery',
      'Largest Indian DevOps/cloud talent pool and MeitY/BFSI enterprise adoption',
      'Local INR invoicing with seamless GST input credit via AISPL',
    ],
    cons: [
      'Steep IAM & networking learning curve; unpredictable data egress fees',
      '18% GST + USD-linked pricing requires strict FinOps budget alerts',
    ],
    risks: [
      'Misconfigured security groups or runaway NAT/egress bills',
      'Deep lock-in to proprietary AWS managed services',
    ],
    benefits: [
      'Scales from Indian fintech startup to unicorn without architectural rewrites',
      'Easiest hiring across Bengaluru, Hyderabad, NCR, and Pune',
    ],
    bestFor: 'Indian fintech/BFSI startups and scaling enterprises needing dual India DR regions',
  },
  {
    id: 'gcp',
    domain: 'cloud',
    aliases: ['gcp', 'google cloud', 'google cloud platform', 'gcp mumbai', 'google cloud india'],
    name: 'Google Cloud Platform (GCP)',
    category: 'AI, Data & Kubernetes Cloud (Mumbai & Delhi NCR)',
    summary: 'Developer-friendly cloud with asia-south1 (Mumbai) & asia-south2 (Delhi NCR) regions, low-latency Jio/Airtel peering, GKE, BigQuery, and Vertex AI.',
    priceEstimate: 'Pay-as-you-go (₹25,000+ free trial credit)',
    priceNumeric: 6500,
    userRating: 4.5,
    reviewCount: '12,000+ reviews',
    specs: {
      'India Regions': 'asia-south1 (Mumbai) & asia-south2 (Delhi NCR)',
      Services: 'GKE, Cloud Run, BigQuery, Vertex AI, Cloud SQL, Firebase',
      Compliance: 'MeitY Empaneled, ISO/SOC2, DPDP Act controls',
      Billing: 'Google Cloud India INR billing + GST support',
    },
    scores: { capability: 89, performance: 94, dx: 91, cost: 83, security: 93, lockin: 82 },
    pros: [
      'Direct private fiber & strong Indian telecom peering in Mumbai + Delhi NCR',
      'Best-in-class Kubernetes (GKE), serverless Cloud Run, BigQuery, and Vertex AI',
      'Cleaner IAM project hierarchy and automatic sustained-use discounts',
    ],
    cons: [
      'Smaller third-party managed SaaS ecosystem than AWS',
      'Fewer legacy Windows/.NET enterprise integrations than Azure',
    ],
    risks: [
      'Requires quota/cost alerts on BigQuery scans and GPU/Vertex AI usage',
      'Smaller legacy IT outsourcing support pool than AWS/Azure',
    ],
    benefits: [
      'Fastest developer velocity for Indian AI startups and container microservices',
      'Low latency across North (Delhi NCR) and West/South (Mumbai) India users',
    ],
    bestFor: 'Indian AI-native startups, D2C analytics teams, and Kubernetes-first engineering orgs',
  },
  {
    id: 'azure',
    domain: 'cloud',
    aliases: ['azure', 'microsoft azure', 'azure india'],
    name: 'Microsoft Azure',
    category: 'Enterprise & Hybrid Cloud (Pune, Chennai & Mumbai)',
    summary: 'Enterprise-focused cloud with 3 India regions (Central India Pune, South India Chennai, West India Mumbai), Entra ID SSO, and Azure OpenAI.',
    priceEstimate: 'Pay-as-you-go (₹16,500 free credit)',
    priceNumeric: 6800,
    userRating: 4.4,
    reviewCount: '19,000+ enterprise reviews',
    specs: {
      'India Regions': 'Central India (Pune), South India (Chennai), West India (Mumbai)',
      Services: 'AKS, App Service, Cosmos DB, Azure OpenAI, Entra ID',
      Compliance: 'MeitY Empaneled, RBI/SEBI enterprise templates',
      Billing: 'Enterprise Agreement INR billing + GST invoice',
    },
    scores: { capability: 92, performance: 91, dx: 79, cost: 77, security: 94, lockin: 70 },
    pros: [
      'Three Indian data center locations (Pune, Chennai, Mumbai) with strong govt/BFSI trust',
      'Seamless Microsoft 365 & Active Directory SSO integration for Indian corporates',
      'Azure Hybrid Benefit reduces Windows/SQL licensing spend',
    ],
    cons: [
      'Portal UX can feel fragmented across legacy and modern blades',
      'Linux/open-source developer ergonomics trail GCP Cloud Run',
    ],
    risks: [
      'Strong tie-in to Microsoft Enterprise Agreements',
      'Occasional GPU capacity limits in Indian regions during peak demand',
    ],
    benefits: [
      'Fastest procurement approval in large Indian IT/enterprise organizations',
      'Strong hybrid on-prem + cloud governance via Azure Arc',
    ],
    bestFor: 'Indian IT enterprises, banks, and Microsoft-stack engineering teams',
  },

  // ==================== AUDIO / HEADPHONES (INDIA) ====================
  {
    id: 'sony-wh-1000xm5',
    domain: 'audio',
    aliases: ['sony wh-1000xm5', 'sony xm5', 'wh-1000xm5', 'sony wh1000xm5'],
    name: 'Sony WH-1000XM5',
    category: 'Wireless ANC Headphones (India)',
    summary: 'Lightweight flagship ANC headphones with class-leading noise cancellation, 30-hour battery, LDAC hi-res audio, and strong Amazon.in/Flipkart sale discounts.',
    priceEstimate: '₹29,990',
    priceNumeric: 29990,
    userRating: 4.6,
    reviewCount: '21,000+ reviews',
    specs: {
      Drivers: '30mm carbon fiber composite',
      ANC: 'Dual processor (V1 + QN1), 8 microphones',
      Battery: '30 hours ANC on (3 min charge = 3 hours)',
      Codecs: 'SBC, AAC, LDAC',
      Weight: '250g',
    },
    scores: { sound: 89, anc: 95, comfort: 87, battery: 92, calls: 88, value: 88 },
    pros: [
      'Top-tier ANC for noisy Indian traffic, metro commutes, and domestic flights',
      'Frequently drops to ₹24,990–₹26,990 during Great Indian Festival / Big Billion Days',
      '30-hour battery and clear 8-mic call quality for WFH Zoom/Teams calls',
    ],
    cons: [
      'Ear cups do not fold inward compactly',
      'Auto-ANC optimizer cannot be locked manually',
    ],
    risks: [
      'Slim headband hinge requires using the hard case inside crowded backpacks',
      'Warm earpads in non-AC humid Indian summers',
    ],
    benefits: [
      'Best all-rounder value under ₹30,000 in India',
      'Reliable multipoint switching between phone & work laptop',
    ],
    bestFor: 'WFH professionals, commuters, and frequent flyers in India',
  },
  {
    id: 'airpods-max',
    domain: 'audio',
    aliases: ['airpods max', 'apple airpods max', 'airpods max usb-c'],
    name: 'Apple AirPods Max (USB-C)',
    category: 'Luxury Apple ANC Headphones (India)',
    summary: 'Anodized aluminum over-ear headphones with Spatial Audio, crisp Transparency Mode, and instant Apple device switching.',
    priceEstimate: '₹59,900',
    priceNumeric: 59900,
    userRating: 4.5,
    reviewCount: '15,000+ reviews',
    specs: {
      Drivers: '40mm Apple-designed dynamic drivers',
      ANC: 'Dual H1 chips + 9 microphones',
      Battery: '20 hours ANC + Spatial Audio',
      Codecs: 'AAC (USB-C Lossless)',
      Weight: '386g',
    },
    scores: { sound: 91, anc: 93, comfort: 78, battery: 76, calls: 91, value: 58 },
    pros: [
      'Best-in-class Transparency Mode and Spatial Audio head tracking',
      'Premium aluminum build with washable magnetic knit cushions',
      'Effortless switching between iPhone, iPad, and Mac',
    ],
    cons: [
      'Almost double the Indian price (₹59,900) of Sony XM5 and Bose QC Ultra',
      'Heavy 386g weight and only 20h battery life',
    ],
    risks: [
      'Noticeable clamping weight during 4+ hour workdays',
      'Poor value if paired with Android/Windows laptops',
    ],
    benefits: [
      'Luxury build and unmatched Apple ecosystem integration',
      'Replaceable magnetic ear cushions',
    ],
    bestFor: 'Dedicated Apple ecosystem users wanting luxury build and Spatial Audio',
  },
  {
    id: 'bose-qc-ultra',
    domain: 'audio',
    aliases: ['bose quietcomfort ultra', 'bose qc ultra', 'qc ultra', 'bose quietcomfort'],
    name: 'Bose QuietComfort Ultra',
    category: 'Comfort & ANC Specialist Headphones (India)',
    summary: 'Plush ergonomic ANC headphones with CustomTune acoustic calibration, aptX Adaptive, and compact foldable travel design.',
    priceEstimate: '₹35,900',
    priceNumeric: 35900,
    userRating: 4.5,
    reviewCount: '8,900+ reviews',
    specs: {
      Drivers: '35mm custom dynamic drivers',
      ANC: 'CustomTune acoustic calibration',
      Battery: '24 hours (18h with Immersive Audio)',
      Codecs: 'SBC, AAC, aptX Adaptive',
      Weight: '252g',
    },
    scores: { sound: 88, anc: 97, comfort: 96, battery: 82, calls: 84, value: 82 },
    pros: [
      'Plush memory-foam earcups deliver top long-session WFH comfort',
      'Strongest low-frequency flight/AC rumble cancellation + compact folding hinge',
      'CustomTune adapts sound to individual ear geometry',
    ],
    cons: [
      'Costs ~₹6,000 more than Sony WH-1000XM5 with shorter 24h battery',
      'Touch volume slider is less tactile than buttons',
    ],
    risks: [
      'ANC cannot be turned completely off (only Aware or Quiet mode)',
      'Mic wind rejection trails Sony XM5 outdoors',
    ],
    benefits: [
      'Superior long-haul comfort and compact carry footprint',
      'Class-leading cabin noise isolation',
    ],
    bestFor: 'Long-haul travelers and WFH buyers prioritizing maximum ear comfort',
  },

  // ==================== INDIAN EDUCATION & CAREER DEGREES ====================
  {
    id: 'mca-degree',
    domain: 'education',
    aliases: ['mca', 'master of computer applications', 'mca degree', 'nit mca'],
    name: 'MCA (Master of Computer Applications)',
    category: 'Postgraduate Technical Degree (India)',
    profileTags: ['technical_cs'],
    summary: '2-year postgraduate CS & software engineering degree (via NIMCET / CUET-PG / TANCET) focused on algorithms, full-stack systems, AI/ML, cloud, and direct tech placements.',
    priceEstimate: '₹1.5L – ₹5L (NITs / Govt) | ₹3L – ₹8L (Private)',
    priceNumeric: 350000,
    userRating: 4.5,
    reviewCount: 'Indian IT & NIT placement data',
    specs: {
      Duration: '2 Years (4 Semesters)',
      'Top Entrances': 'NIMCET (NITs), CUET-PG, MAH-MCA-CET, TANCET',
      'Core Curriculum': 'DSA, OS, DBMS, Cloud Computing, AI/ML, System Design',
      'Avg Starting CTC': '₹6–14 LPA (Tier-1 NITs/Top Univ) | ₹4–7 LPA (Tier-2)',
      'Tuition Fees': '₹1.5 Lakh – ₹5 Lakh (High ROI in Govt/NITs)',
    },
    scores: { growth: 88, financial: 91, lifestyle: 82, risk: 89, alignment: 87 },
    pros: [
      'Compounds a CS/BCA/B.Sc IT background directly into high-demand SDE, AI & Cloud roles',
      'Dramatically lower fees (₹1.5L–₹5L at NITs) and lower education loan burden than top MBAs',
      'Tech placements at Tier-1 NITs rival B.Tech CS packages with strong global remote/product upside',
    ],
    cons: [
      'Less relevant if you dislike coding or want pure Finance/Marketing/Consulting roles',
      'Placement quality varies sharply between NITs/top universities and Tier-3 colleges',
    ],
    risks: [
      'Requires consistent DSA, projects, and internship prep to stand out in a competitive IT market',
      'Low ROI if done from an unranked college without hands-on coding skills',
    ],
    benefits: [
      'Fastest low-debt bridge to Tier-1 product engineering & AI careers for BCA/B.Sc CS grads',
      'Strong long-term technical compounding without leaving the software track',
    ],
    bestFor: 'CS / BCA / B.Sc IT students who enjoy coding and want Software, AI, or Cloud careers',
    whyBestTemplate:
      'MCA is the best choice when you have a Computer Science / BCA / IT foundation and enjoy coding or building systems. At ₹1.5L–₹5L in NITs or top state universities, it avoids heavy MBA debt while qualifying you directly for Software Engineer, AI/ML, and Cloud roles.',
  },
  {
    id: 'mba-degree',
    domain: 'education',
    aliases: ['mba', 'master of business administration', 'mba degree', 'iim mba', 'pgdm'],
    name: 'MBA (Master of Business Administration)',
    category: 'Postgraduate Management & Leadership Degree (India)',
    profileTags: ['management_business'],
    summary: '2-year management degree (via CAT / XAT / NMAT / SNAP / TANCET) leading to Product Management, Consulting, Finance, Marketing, and Business Leadership roles.',
    priceEstimate: '₹6L – ₹12L (Tier-2) | ₹18L – ₹27L (IIMs / Top B-Schools)',
    priceNumeric: 1800000,
    userRating: 4.6,
    reviewCount: 'Indian B-School & IIM placement consensus',
    specs: {
      Duration: '2 Years (Full-Time / Executive)',
      'Top Entrances': 'CAT, XAT, SNAP, NMAT, CMAT, TANCET',
      'Core Curriculum': 'Strategy, Finance, Marketing, Operations, Product Mgmt, Analytics',
      'Avg Starting CTC': '₹18–32 LPA (IIMs/Top 15) | ₹8–14 LPA (Tier-2)',
      'Tuition Fees': '₹18 Lakh – ₹27 Lakh (Top B-Schools) | ₹5L – ₹12L (State/Tier-2)',
    },
    scores: { growth: 91, financial: 84, lifestyle: 76, risk: 75, alignment: 85 },
    pros: [
      'Unmatched career pivot into Product Management, Consulting, Investment Banking, and Leadership',
      'High starting CTC ceiling and powerful alumni network from IIMs / XLRI / FMS / SPJIMR',
      'Open to all graduation streams (CS, Commerce, Arts, Engineering) with zero coding requirement',
    ],
    cons: [
      'Very high tuition fees (₹18L–₹27L at top B-Schools) and intense CAT competition (98+ percentile)',
      'Moves you away from hands-on software engineering into management, decks, and client targets',
    ],
    risks: [
      'Large education loan risk if graduating from an average Tier-2/3 college with modest placement',
      'Higher workplace pressure/travel hours in Consulting and Sales/Finance roles',
    ],
    benefits: [
      'Fast-tracks leadership trajectory, business acumen, and cross-functional executive roles',
      'Best option if you want to pivot out of coding into Product, Strategy, or Entrepreneurship',
    ],
    bestFor: 'Aspiring Product Managers, Consultants, Finance/Marketing leaders, and non-CS graduates',
    whyBestTemplate:
      'MBA is the best choice when your goal is Product Management, Consulting, Finance, Marketing, or Executive Leadership rather than hands-on coding. It offers the highest management compensation ceiling and powerful alumni networks, especially from IIMs/Tier-1 B-schools.',
  },
  {
    id: 'mtech-degree',
    domain: 'education',
    aliases: ['mtech', 'm.tech', 'm tech', 'master of technology', 'iit mtech'],
    name: 'M.Tech (IIT / NIT via GATE)',
    category: 'Research & Specialized Engineering Degree (India)',
    profileTags: ['technical_cs'],
    summary: '2-year specialized engineering & research master’s (via GATE) offering IIT/NIT brand prestige, monthly AICTE/MHRD stipend (₹12,400/mo), and R&D/Core/AI placements.',
    priceEstimate: '₹1L – ₹3L (Subsidized with ₹12,400/mo GATE Stipend)',
    priceNumeric: 180000,
    userRating: 4.7,
    reviewCount: 'IIT/NIT GATE placement data',
    specs: {
      Duration: '2 Years (Thesis + Coursework)',
      'Top Entrances': 'GATE (IITs, IISc, NITs, IIITs)',
      'Core Curriculum': 'Advanced AI/ML, Systems, VLSI, Distributed Computing, Research',
      'Avg Starting CTC': '₹16–28 LPA (Top IITs/IISc CS)',
      'Tuition Fees': '₹1L – ₹2.5L (Offset by ₹12,400/mo stipend)',
    },
    scores: { growth: 92, financial: 93, lifestyle: 80, risk: 87, alignment: 89 },
    pros: [
      'Highest ROI technical degree in India — low fees plus ₹12,400/month GATE stipend',
      'Top IITs/IISc open doors to AI Research, Deep Tech, Core Semiconductors, and FAANG SDE-2',
    ],
    cons: [
      'Requires cracking GATE (very high competition) and B.Tech/M.Sc eligibility (not open directly after 3-yr BCA)',
      'Heavy academic/thesis rigor across 2 years',
    ],
    risks: [
      'GATE preparation opportunity cost if attempting multiple drops',
    ],
    benefits: [
      'Debt-free IIT/IISc alumni brand and deep specialization',
    ],
    bestFor: 'B.Tech/BE/M.Sc graduates targeting IIT/IISc research, AI, or core engineering roles',
    whyBestTemplate:
      'M.Tech at an IIT/NIT via GATE delivers the highest financial ROI for B.Tech/M.Sc engineers targeting specialized AI, Systems, or Core R&D roles with minimal debt.',
  },
  {
    id: 'btech-cse',
    domain: 'education',
    aliases: ['btech', 'b.tech', 'btech cse', 'b.tech cse', 'be cse'],
    name: 'B.Tech / B.E. (Computer Science)',
    category: 'Undergraduate Engineering Degree (India)',
    profileTags: ['technical_cs'],
    summary: '4-year flagship engineering degree (JEE / State CET) with highest campus placement reach across FAANG, product startups, and global tech.',
    priceEstimate: '₹4L – ₹12L (NITs/IITs) | ₹6L – ₹20L (Private)',
    priceNumeric: 800000,
    userRating: 4.7,
    reviewCount: 'All-India engineering placement consensus',
    specs: {
      Duration: '4 Years',
      'Top Entrances': 'JEE Main, JEE Advanced, BITSAT, VITEEE, MHT-CET / TNEA',
      'Avg Starting CTC': '₹10–25 LPA (IITs/NITs/IIITs) | ₹4.5–9 LPA (Tier-2)',
    },
    scores: { growth: 93, financial: 89, lifestyle: 79, risk: 86, alignment: 90 },
    pros: [
      'Direct eligibility for GATE M.Tech, campus FAANG internships, and global tech visas',
      'Strongest peer network and 4-year hackathon/open-source ecosystem',
    ],
    cons: [
      'Higher fees and 4-year duration vs 3-year BCA',
      'Heavy Physics/Chemistry entrance prep (JEE) required for top colleges',
    ],
    risks: ['Tier-3 private engineering colleges carry high fees with weak core placements'],
    benefits: ['Gold-standard technical degree recognized worldwide'],
    bestFor: '12th MPC students aiming for top engineering/AI product careers',
    whyBestTemplate: 'B.Tech CSE is the gold-standard undergraduate path when you want top product company placements, global eligibility, and deep engineering foundations.',
  },
  {
    id: 'bca-degree',
    domain: 'education',
    aliases: ['bca', 'bachelor of computer applications'],
    name: 'BCA (Bachelor of Computer Applications)',
    category: 'Undergraduate CS & Applications Degree (India)',
    profileTags: ['technical_cs'],
    summary: '3-year focused software & IT degree (no JEE Physics/Chemistry) ideal as a fast, affordable launchpad into coding or NIMCET MCA.',
    priceEstimate: '₹1L – ₹4.5L (3 Years Total)',
    priceNumeric: 250000,
    userRating: 4.3,
    reviewCount: 'Indian IT graduate consensus',
    specs: {
      Duration: '3 Years',
      'Eligibility': '12th Pass (Any stream / Maths preferred)',
      'Next Step': 'Junior Developer / NIT MCA via NIMCET',
    },
    scores: { growth: 80, financial: 88, lifestyle: 86, risk: 82, alignment: 85 },
    pros: [
      'Affordable fees, 3-year duration, and zero JEE Physics/Chemistry burden',
      'Focuses directly on programming, DBMS, web dev, and leads cleanly to NIT MCA',
    ],
    cons: [
      'Entry-level starting salary after only BCA is lower than B.Tech CSE unless paired with MCA or strong portfolio',
    ],
    risks: ['Often requires MCA or standout projects to clear B.Tech-only campus filters'],
    benefits: ['Fastest practical entry into software for non-JEE or commerce+CS students'],
    bestFor: 'Students wanting a practical, affordable 3-year coding degree + MCA pathway',
    whyBestTemplate: 'BCA is best when you want a focused 3-year coding curriculum without JEE Physics/Chemistry and plan to pair it with skills or an NIT MCA.',
  },

  // ==================== ADDITIONAL INDIAN MOBILES, LAPTOPS & BIKES ====================
  {
    id: 'nothing-phone-2a',
    domain: 'smartphone',
    aliases: ['nothing phone 2a', 'nothing phone (2a)', 'nothing 2a', 'nothing phone 2a plus'],
    name: 'Nothing Phone (2a)',
    category: 'Mid-Range Clean UI Smartphone (India)',
    summary: 'Distinctive Glyph-interface 5G phone with clean Nothing OS, 120Hz AMOLED, 5,000 mAh battery, and Dimensity 7200 Pro at ₹23,999.',
    priceEstimate: '₹23,999',
    priceNumeric: 23999,
    userRating: 4.5,
    reviewCount: '19,000+ Flipkart reviews',
    specs: {
      Processor: 'MediaTek Dimensity 7200 Pro (4nm)',
      Display: '6.7" Flexible AMOLED, 120Hz, 1300 nits',
      Camera: '50MP OIS Main + 50MP Ultrawide',
      Battery: '5,000 mAh, 45W wired (charger sold separately)',
      Software: 'Nothing OS (Zero bloatware, 3 yrs OS)',
    },
    scores: { performance: 78, camera: 79, battery: 88, display: 86, value: 94, ecosystem: 88 },
    pros: [
      'Cleanest zero-bloatware Android experience under ₹25,000 in India',
      'Iconic transparent Glyph design and smooth 120Hz AMOLED display',
    ],
    cons: ['No charger in the box; plastic back scratches without a case'],
    risks: ['Not intended for heavy 120fps competitive gaming'],
    benefits: ['Great daily driver value under ₹25,000'],
    bestFor: 'Students and clean-software lovers on a ₹20k–₹25k budget',
  },
  {
    id: 'himalayan-450',
    domain: 'transportation',
    aliases: ['royal enfield himalayan 450', 'himalayan 450', 're himalayan 450', 'himalayan'],
    name: 'Royal Enfield Himalayan 450',
    category: 'Adventure Touring Motorcycle (India)',
    summary: 'Liquid-cooled 452cc Sherpa engine ADV bike built for Ladakh, Spiti, broken Indian highways, and long-distance touring.',
    priceEstimate: '₹2.85 Lakh (Ex-showroom)',
    priceNumeric: 285000,
    userRating: 4.7,
    reviewCount: '6,800+ Indian rider reviews',
    specs: {
      Engine: '452cc Liquid-Cooled Single (40 PS, 40 Nm)',
      Suspension: '43mm Showa USD Forks (200mm travel)',
      Mileage: '~28–30 km/l, 17L fuel tank',
      'Ground Clearance': '230 mm',
      'Features': 'Tripper Dash TFT with Google Maps, Ride-by-Wire, Switchable ABS',
    },
    scores: { efficiency: 78, performance: 88, safety: 86, practicality: 90, cost: 88, reliability: 85 },
    pros: [
      'Plush Showa suspension glides over deep Indian potholes and Ladakh trails',
      '₹54,000+ more affordable than KTM 390 Adventure with Pan-India RE service',
    ],
    cons: ['Heavy 196 kg kerb weight in tight city U-turns; tubed tyres on base variants'],
    risks: ['Tall seat height (825mm standard) requires test ride for shorter riders'],
    benefits: ['Best-value true adventure tourer across India'],
    bestFor: 'Long-distance tourers, Ladakh riders, and comfort-first ADV enthusiasts',
  },
  {
    id: 'ktm-390-adventure',
    domain: 'transportation',
    aliases: ['ktm 390 adventure', 'ktm adventure 390', '390 adventure'],
    name: 'KTM 390 Adventure',
    category: 'High-Performance Adventure Bike (India)',
    summary: 'Sharp, lightweight 399cc ADV motorcycle with Cornering ABS, Traction Control, Quickshifter+, and punchy highway performance.',
    priceEstimate: '₹3.39 Lakh (Ex-showroom)',
    priceNumeric: 339000,
    userRating: 4.6,
    reviewCount: '4,500+ rider reviews',
    specs: {
      Engine: '373–399cc Liquid-Cooled (43.5–46 PS)',
      Electronics: 'Cornering ABS, Motorcycle Traction Control, Quickshifter+',
      Mileage: '~26–28 km/l',
      Weight: '177 kg (lighter & sharper handling)',
    },
    scores: { efficiency: 74, performance: 94, safety: 91, practicality: 83, cost: 76, reliability: 84 },
    pros: [
      'Lighter chassis and sharper high-RPM highway overtake punch',
      'Segment-leading rider electronics (Cornering ABS + Quickshifter+)',
    ],
    cons: ['Higher price and firmer suspension vs Himalayan 450 on bad roads'],
    risks: ['High-revving engine feels less relaxed in slow bumper-to-bumper traffic'],
    benefits: ['Thrilling highway & twisties performance with top safety electronics'],
    bestFor: 'Spirited highway riders wanting lightweight agility and cornering electronics',
  },

  // ==================== FINANCE & INVESTING (INDIA) ====================
  {
    id: 'zerodha',
    domain: 'finance',
    aliases: ['zerodha', 'zerodha kite', 'zerodha coin', 'kite'],
    name: 'Zerodha (Kite & Coin)',
    category: 'Discount Stock Broker & Direct MF Platform (India)',
    summary: 'India’s trusted pioneer discount broker offering zero-brokerage equity delivery, zero-commission direct mutual funds (Coin), and pro charting.',
    priceEstimate: '₹0 Delivery | ₹20/order Intraday & F&O | ₹300/yr AMC',
    priceNumeric: 300,
    userRating: 4.7,
    reviewCount: '1.5 Crore+ Indian investors',
    specs: {
      'Equity Delivery': '₹0 Brokerage',
      'Intraday / F&O': 'Flat ₹20 per executed order',
      'Mutual Funds': '0% Commission Direct Plans via Coin',
      'Tools': 'Kite Web/App, Console Tax P&L, Varsity Education, Streak/Sensibull',
    },
    scores: { cost: 92, returns: 90, usability: 93, safety: 96, flexibility: 94 },
    pros: [
      'Fast, clutter-free Kite UI and industry-best Console tax & P&L reports',
      'Zero delivery brokerage & zero-commission Direct Mutual Funds',
      'No spam calls, zero aggressive F&O push notifications, and Varsity education',
    ],
    cons: ['₹300/year Demat AMC (above BSDA threshold) and separate apps for stocks (Kite) vs MFs (Coin)'],
    risks: ['Peak market-open volume spikes occasionally cause brief order-book slowdowns'],
    benefits: ['Cleanest long-term wealth & active trading platform in India'],
    bestFor: 'Serious long-term investors, traders, and tax-conscious Indian earners',
    whyBestTemplate: 'Zerodha is best if you want clean pro-grade reporting (Console), zero spam, and seamless scaling from SIPs to stocks and F&O.',
  },
  {
    id: 'groww',
    domain: 'finance',
    aliases: ['groww', 'groww app'],
    name: 'Groww',
    category: 'Beginner-Friendly Mutual Fund & Stock App (India)',
    summary: 'India’s most popular beginner-friendly investing app combining Direct Mutual Funds, Stocks, UPI, and F&O inside one unified, simple mobile interface.',
    priceEstimate: '₹0 AMC | ₹20 or 0.05% Delivery/Intraday',
    priceNumeric: 0,
    userRating: 4.6,
    reviewCount: '1 Crore+ active Indian users',
    specs: {
      'Account AMC': '₹0 Annual Maintenance Charge',
      'Equity Delivery': '₹20 or 0.05% per order (whichever is lower)',
      'Mutual Funds': '0% Commission Direct SIPs inside main app',
      'UX': 'Single all-in-one app for MF, Stocks, Gold & UPI',
    },
    scores: { cost: 87, returns: 89, usability: 95, safety: 92, flexibility: 88 },
    pros: [
      'Zero annual AMC and ultra-simple single-app onboarding for first-time SIP investors',
      'Stocks and Mutual Funds together in one clean dashboard',
    ],
    cons: ['Charges equity delivery brokerage (up to ₹20/order) unlike Zerodha’s ₹0 delivery'],
    risks: ['Simpler charting & tax analytics compared to Zerodha Kite/Console for active traders'],
    benefits: ['Fastest 5-minute start for beginners doing monthly Mutual Fund SIPs'],
    bestFor: 'First-time investors, college students, and monthly Mutual Fund SIP users',
    whyBestTemplate: 'Groww is best for beginners starting monthly Direct Mutual Fund SIPs with ₹0 AMC inside one clean mobile app.',
  },

  // ==================== AI TOOLS & PRODUCTIVITY ====================
  {
    id: 'notion',
    domain: 'productivity',
    aliases: ['notion', 'notion app', 'notion ai'],
    name: 'Notion',
    category: 'All-in-One Cloud Workspace & Docs',
    summary: 'Collaborative cloud workspace combining docs, relational databases, project boards, wikis, and Notion AI for teams and students.',
    priceEstimate: 'Free (Personal) | ~₹850/mo (Plus)',
    priceNumeric: 850,
    userRating: 4.6,
    reviewCount: '30,000+ reviews',
    specs: {
      Storage: 'Cloud-hosted with real-time team multiplayer',
      Databases: 'Relational tables, Kanban, Calendar, Timeline',
      Platform: 'Web, Windows, macOS, iOS, Android',
    },
    scores: { capability: 93, usability: 86, cost: 85, privacy: 72, ecosystem: 94 },
    pros: [
      'Unmatched relational databases and real-time team collaboration',
      'Generous free tier for individual students & personal projects',
    ],
    cons: ['Requires internet for full sync (limited offline mode); cloud lock-in'],
    risks: ['Large workspaces with thousands of blocks can feel sluggish'],
    benefits: ['Single hub for team wikis, tasks, and notes'],
    bestFor: 'Teams, startups, and students needing shared wikis & databases',
  },
  {
    id: 'obsidian',
    domain: 'productivity',
    aliases: ['obsidian', 'obsidian md'],
    name: 'Obsidian',
    category: 'Local-First Markdown Knowledge Base',
    summary: 'Blazing-fast local-first Markdown note-taking & second-brain app with graph view, 1,500+ community plugins, and 100% offline ownership.',
    priceEstimate: 'Free (Personal) | ~₹350/mo (Sync optional)',
    priceNumeric: 0,
    userRating: 4.8,
    reviewCount: '18,000+ power-user reviews',
    specs: {
      Storage: '100% Local plain-text Markdown files on your device',
      'Offline Speed': 'Instant startup & zero internet dependency',
      Plugins: '1,500+ community plugins + Canvas + Graph View',
    },
    scores: { capability: 90, usability: 84, cost: 96, privacy: 99, ecosystem: 92 },
    pros: [
      '100% local privacy, plain Markdown files (zero vendor lock-in), and instant offline speed',
      'Free for personal use with massive plugin ecosystem',
    ],
    cons: ['No built-in real-time Google-Docs-style multiplayer team editing'],
    risks: ['Cross-device sync requires paid Obsidian Sync or setting up Git/iCloud/Syncthing'],
    benefits: ['Future-proof personal knowledge vault that works offline forever'],
    bestFor: 'Developers, researchers, and writers wanting speed, privacy & offline control',
  },
];

/**
 * Finds the best curated match in KNOWLEDGE_BASE by normalized alias or fuzzy token overlap.
 * @param {string} query
 * @returns {object|null}
 */
export function findCuratedMatch(query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return null;

  for (const item of KNOWLEDGE_BASE) {
    if (item.aliases.some((alias) => alias === q)) {
      return { item, matchConfidence: 0.98 };
    }
  }

  // Keep single-digit version numbers (e.g. "8", "9", "2") so "Pixel 8 Pro" never matches "Pixel 9 Pro"
  const tokenize = (str) => str.split(/[^a-z0-9]+/).filter((t) => t.length > 1 || /^\d+$/.test(t));
  const qTokens = tokenize(q);
  const qNums = qTokens.filter((t) => /^\d+$/.test(t));

  let best = null;
  let bestScore = 0;

  for (const item of KNOWLEDGE_BASE) {
    for (const alias of item.aliases) {
      const aTokens = tokenize(alias);
      const aNums = aTokens.filter((t) => /^\d+$/.test(t));

      // Reject if both specify different numeric model/version numbers (e.g. 8 vs 9, 15 vs 16)
      if (qNums.length > 0 && aNums.length > 0) {
        const hasSameNum = qNums.some((n) => aNums.includes(n));
        if (!hasSameNum) continue;
      }

      if (q.includes(alias) || alias.includes(q)) {
        const lenRatio = Math.min(q.length, alias.length) / Math.max(q.length, alias.length);
        if (lenRatio >= 0.72 && lenRatio > bestScore) {
          bestScore = lenRatio;
          best = item;
        }
      }
      const overlap = qTokens.filter((t) => aTokens.includes(t)).length;
      const union = new Set([...qTokens, ...aTokens]).size || 1;
      const jaccard = overlap / union;
      if (jaccard >= 0.72 && jaccard > bestScore) {
        bestScore = jaccard;
        best = item;
      }
    }
  }

  return best ? { item: best, matchConfidence: Math.min(0.95, 0.7 + bestScore * 0.25) } : null;
}
