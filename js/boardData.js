// Digitized FFK Kids Balance Board data: 3 concentric tracks, 6 card decks, and riba-free loan rules.
(function (global) {
  const CX = 360;
  const CY = 360;

  // Helper: 8 points on Circle 1 (Hasobah inner pink ring)
  function ringPoint(index, total, radius) {
    const angle = (-90 + (index * 360) / total) * (Math.PI / 180);
    return {
      x: Math.round(CX + radius * Math.cos(angle)),
      y: Math.round(CY + radius * Math.sin(angle))
    };
  }

  // Helper: 20 points along a 5-pointed star for Circle 2 (Tijarah yellow star)
  function starPoints() {
    const vertices = [];
    const outerR = 235;
    const innerR = 150;
    for (let i = 0; i < 10; i++) {
      const angle = (-90 + i * 36) * (Math.PI / 180);
      const r = i % 2 === 0 ? outerR : innerR;
      vertices.push({
        x: CX + r * Math.cos(angle),
        y: CY + r * Math.sin(angle)
      });
    }
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = vertices[i];
      const b = vertices[(i + 1) % 10];
      pts.push({ x: Math.round(a.x), y: Math.round(a.y) });
      pts.push({ x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) });
    }
    return pts;
  }

  // Helper: 24 points along outer square perimeter for Circle 3 (Jihad Bisnes blue track)
  function squarePoints() {
    const min = 52;
    const max = 668;
    const span = max - min;
    const step = span / 6;
    const pts = [];
    // Bottom-left moving clockwise: left side up, top right, right down, bottom left
    for (let i = 0; i < 6; i++) pts.push({ x: min, y: Math.round(max - i * step) });
    for (let i = 0; i < 6; i++) pts.push({ x: Math.round(min + i * step), y: min });
    for (let i = 0; i < 6; i++) pts.push({ x: max, y: Math.round(min + i * step) });
    for (let i = 0; i < 6; i++) pts.push({ x: Math.round(max - i * step), y: max });
    return pts;
  }

  const hasobahCoords = Array.from({ length: 8 }, (_, i) => ringPoint(i, 8, 108));
  const tijarahCoords = starPoints();
  const jihadCoords = squarePoints();

  const hasobahTiles = [
    { id: 0, label: "START", short: "START", type: "start", amount: 50, desc: "Hasobah Start! Complete loops to earn +RM50 pocket-money bonus." },
    { id: 1, label: "Mow Neighbor's Lawn", short: "+RM30", type: "revenue", amount: 30, desc: "You mowed the neighbor's lawn and earned RM30." },
    { id: 2, label: "Wash Family Dishes", short: "+RM20", type: "revenue", amount: 20, desc: "You washed the dishes and received RM20 pocket money." },
    { id: 3, label: "Lemonade Stand", short: "+RM50", type: "revenue", amount: 50, desc: "You sold fresh lemonade and earned RM50!" },
    { id: 4, label: "School Canteen Snack", short: "-RM10", type: "expense", amount: 10, desc: "You bought a healthy snack at school for RM10." },
    { id: 5, label: "Sell Old Storybooks", short: "+RM50", type: "revenue", amount: 50, desc: "You sold old storybooks and earned RM50." },
    { id: 6, label: "Tidy Up the Garden", short: "+RM25", type: "revenue", amount: 25, desc: "You tidied the garden and earned RM25." },
    { id: 7, label: "Car Wash Helper", short: "+RM45", type: "revenue", amount: 45, desc: "You helped wash your uncle's car and earned RM45." }
  ].map((t, i) => Object.assign(t, hasobahCoords[i]));

  const tijarahTiles = [
    { id: 0, label: "START (Tijarah)", short: "START", type: "start", desc: "Tijarah Start! Claim your Kad Cucur Atap business income every full loop." },
    { id: 1, label: "Collect Letter T.I.J.A.R.A.H", short: "LETTER", type: "letter", letterPool: "TIJARAH", value: 500, desc: "Draw a letter from T.I.J.A.R.A.H (worth RM500)." },
    { id: 2, label: "Kad Pelaburan (Investment)", short: "INVEST", type: "card_pelaburan", desc: "Draw an Investment Card and follow the instruction." },
    { id: 3, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Good deed! Earn 2 Mata Amal stars." },
    { id: 4, label: "Bonus RM2,000", short: "+RM2k", type: "revenue", amount: 2000, desc: "Great sales! Receive a RM2,000 bonus." },
    { id: 5, label: "Lose 1 Turn / Rescue", short: "SKIP?", type: "skip_or_rescue", desc: "Hit a delay! Answer a Rescue Question to keep your next turn." },
    { id: 6, label: "Collect Letter T.I.J.A.R.A.H", short: "LETTER", type: "letter", letterPool: "TIJARAH", value: 500, desc: "Draw a letter from T.I.J.A.R.A.H (worth RM500)." },
    { id: 7, label: "Business Revenue", short: "+RM600", type: "revenue", amount: 600, desc: "Customers bought your products! Earn RM600." },
    { id: 8, label: "Kad Pelaburan (Investment)", short: "INVEST", type: "card_pelaburan", desc: "Draw an Investment Card and follow the instruction." },
    { id: 9, label: "Shop Electricity Bill", short: "-RM200", type: "expense", amount: 200, desc: "Pay your shop electricity bill of RM200." },
    { id: 10, label: "Collect Letter T.I.J.A.R.A.H", short: "LETTER", type: "letter", letterPool: "TIJARAH", value: 500, desc: "Draw a letter from T.I.J.A.R.A.H (worth RM500)." },
    { id: 11, label: "Lose 1 Turn / Rescue", short: "SKIP?", type: "skip_or_rescue", desc: "Hit a delay! Answer a Rescue Question to keep your next turn." },
    { id: 12, label: "Bonus RM2,000", short: "+RM2k", type: "revenue", amount: 2000, desc: "Weekend market boom! Earn RM2,000 bonus." },
    { id: 13, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Community kindness! Earn 2 Mata Amal stars." },
    { id: 14, label: "Collect Letter T.I.J.A.R.A.H", short: "LETTER", type: "letter", letterPool: "TIJARAH", value: 500, desc: "Draw a letter from T.I.J.A.R.A.H (worth RM500)." },
    { id: 15, label: "Kad Pelaburan (Investment)", short: "INVEST", type: "card_pelaburan", desc: "Draw an Investment Card and follow the instruction." },
    { id: 16, label: "Business Revenue", short: "+RM800", type: "revenue", amount: 800, desc: "Receive RM800 from loyal customers." },
    { id: 17, label: "Lose 1 Turn / Rescue", short: "SKIP?", type: "skip_or_rescue", desc: "Delivery delay! Answer a Rescue Question to keep your next turn." },
    { id: 18, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Help a friend! Earn 2 Mata Amal stars." },
    { id: 19, label: "Collect Letter T.I.J.A.R.A.H", short: "LETTER", type: "letter", letterPool: "TIJARAH", value: 500, desc: "Draw a letter from T.I.J.A.R.A.H (worth RM500)." }
  ].map((t, i) => Object.assign(t, tijarahCoords[i]));

  const jihadTiles = [
    { id: 0, label: "START (Pilihan Bistari)", short: "START", type: "start", desc: "Jihad Bisnes Start! Claim your Pilihan Bistari business income every full loop." },
    { id: 1, label: "Collect Letter J.I.H.A.D B.I.S.N.E.S", short: "LETTER", type: "letter", letterPool: "JIHADBISNES", value: 1000, desc: "Draw a letter from J.I.H.A.D B.I.S.N.E.S (worth RM1,000)." },
    { id: 2, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Earn 2 Mata Amal stars for ethical business!" },
    { id: 3, label: "Kad Pendapatan (Income)", short: "INCOME", type: "card_pendapatan", desc: "Draw an Income Card and collect payment from the Jurubank." },
    { id: 4, label: "Pay Old Debt", short: "-RM300", type: "expense", amount: 300, desc: "Settle an old supplier debt of RM300." },
    { id: 5, label: "Kad Fitrah (Expense)", short: "FITRAH", type: "card_fitrah", desc: "Draw a Daily Expense (Fitrah) Card and pay the bank." },
    { id: 6, label: "Pay Damaged Goods", short: "-RM250", type: "expense", amount: 250, desc: "Replace damaged stock for RM250." },
    { id: 7, label: "Lose 1 Turn / Rescue", short: "SKIP?", type: "skip_or_rescue", desc: "Supply delay! Answer a Rescue Question to keep your turn." },
    { id: 8, label: "Profit Increased", short: "+RM800", type: "revenue", amount: 800, desc: "Your business efficiency improved! Earn RM800." },
    { id: 9, label: "Collect Letter J.I.H.A.D B.I.S.N.E.S", short: "LETTER", type: "letter", letterPool: "JIHADBISNES", value: 1000, desc: "Draw a letter from J.I.H.A.D B.I.S.N.E.S (worth RM1,000)." },
    { id: 10, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Earn 2 Mata Amal stars!" },
    { id: 11, label: "Kad Pendapatan (Income)", short: "INCOME", type: "card_pendapatan", desc: "Draw an Income Card and collect from the Jurubank." },
    { id: 12, label: "Business Expense", short: "-RM1,500", type: "expense", amount: 1500, desc: "Pay monthly business operations of RM1,500." },
    { id: 13, label: "Kad Fitrah (Expense)", short: "FITRAH", type: "card_fitrah", desc: "Draw a Daily Expense (Fitrah) Card and pay the bank." },
    { id: 14, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Earn 2 Mata Amal stars!" },
    { id: 15, label: "Lose 1 Turn / Rescue", short: "SKIP?", type: "skip_or_rescue", desc: "Stock audit! Answer a Rescue Question to keep your turn." },
    { id: 16, label: "Save Business Profit to Tabung", short: "-RM500", type: "expense", amount: 500, desc: "Save RM500 into your business emergency reserve (Tabung)." },
    { id: 17, label: "Collect Letter J.I.H.A.D B.I.S.N.E.S", short: "LETTER", type: "letter", letterPool: "JIHADBISNES", value: 1000, desc: "Draw a letter from J.I.H.A.D B.I.S.N.E.S (worth RM1,000)." },
    { id: 18, label: "Kad Pendapatan (Income)", short: "INCOME", type: "card_pendapatan", desc: "Draw an Income Card and collect from the Jurubank." },
    { id: 19, label: "Charity Donation (+2 Stars)", short: "DONATE", type: "charity", amount: 5000, stars: 2, desc: "Donate RM5,000 to charity and earn +2 Mata Amal stars!" },
    { id: 20, label: "Kad Fitrah (Expense)", short: "FITRAH", type: "card_fitrah", desc: "Draw a Daily Expense (Fitrah) Card and pay the bank." },
    { id: 21, label: "Mata Amal (+2 Stars)", short: "+2 ★", type: "mata_amal", stars: 2, desc: "Earn 2 Mata Amal stars!" },
    { id: 22, label: "Collect Letter J.I.H.A.D B.I.S.N.E.S", short: "LETTER", type: "letter", letterPool: "JIHADBISNES", value: 1000, desc: "Draw a letter from J.I.H.A.D B.I.S.N.E.S (worth RM1,000)." },
    { id: 23, label: "Business Order Completed", short: "+RM3,400", type: "revenue", amount: 3400, desc: "Big order completed! Earn RM3,400." }
  ].map((t, i) => Object.assign(t, jihadCoords[i]));

  global.FFK_BOARD_DATA = {
    circleOrder: ["hasobah", "tijarah", "jihad_bisnes"],
    circles: {
      hasobah: {
        id: "hasobah",
        number: 1,
        name: "Circle 1: Laluan Hasobah",
        subtitle: "Earning Pocket Money",
        color: "#ec4899",
        softBg: "rgba(236, 72, 153, 0.16)",
        targetLoops: 2,
        tiles: hasobahTiles
      },
      tijarah: {
        id: "tijarah",
        number: 2,
        name: "Circle 2: Laluan Tijarah",
        subtitle: "Cash Inflow & Outflow",
        color: "#facc15",
        softBg: "rgba(250, 204, 21, 0.16)",
        targetCash: 5000,
        targetLetters: ["T", "I", "J", "A", "R", "A", "H"],
        letterValue: 500,
        tiles: tijarahTiles
      },
      jihad_bisnes: {
        id: "jihad_bisnes",
        number: 3,
        name: "Circle 3: Laluan Jihad Bisnes",
        subtitle: "Managing & Balancing Wealth",
        color: "#3b82f6",
        softBg: "rgba(59, 130, 246, 0.16)",
        targetCash: 50000,
        targetStars: 5,
        targetLetters: ["J", "I", "H", "A", "D", "B", "I", "S", "N", "E", "S"],
        letterValue: 1000,
        tiles: jihadTiles
      }
    },
    cards: {
      cucurAtap: [
        { id: "CA-1", title: "Fresh Juice Stall", loopIncome: 900, desc: "Sell refreshing fruit juices after school. Earn RM900 every full Tijarah loop." },
        { id: "CA-2", title: "Cupcake Home Bakery", loopIncome: 1100, desc: "Bake delicious cupcakes for neighbors. Earn RM1,100 every full Tijarah loop." },
        { id: "CA-3", title: "Handmade Craft Booth", loopIncome: 800, desc: "Sell bracelets & bookmarks. Earn RM800 every full Tijarah loop." },
        { id: "CA-4", title: "Mini Book & Comic Rental", loopIncome: 1000, desc: "Rent storybooks to classmates. Earn RM1,000 every full Tijarah loop." }
      ],
      pilihanBistari: [
        { id: "PB-1", title: "Ocean Eco-Bakery Sdn Bhd", companyValue: 10000, buyIn: 1000, loopIncome: 4500, desc: "10% Buy-In: RM1,000 | Loop Income: RM4,500 per full Jihad Bisnes loop." },
        { id: "PB-2", title: "Junior Tech EduStudio", companyValue: 15000, buyIn: 1500, loopIncome: 6000, desc: "10% Buy-In: RM1,500 | Loop Income: RM6,000 per full Jihad Bisnes loop." },
        { id: "PB-3", title: "Green Farm Organic Co.", companyValue: 12000, buyIn: 1200, loopIncome: 5200, desc: "10% Buy-In: RM1,200 | Loop Income: RM5,200 per full Jihad Bisnes loop." },
        { id: "PB-4", title: "Smart Stationery Supply", companyValue: 8000, buyIn: 800, loopIncome: 3800, desc: "10% Buy-In: RM800 | Loop Income: RM3,800 per full Jihad Bisnes loop." }
      ],
      pelaburan: [
        { id: "INV-1", title: "Ethical Tech Share Dividend", type: "revenue", amount: 1200, desc: "Your halal tech shares performed well! Collect RM1,200 dividend." },
        { id: "INV-2", title: "Gold Savings Appreciation", type: "revenue", amount: 900, desc: "Your gold savings unit grew in value! Collect RM900." },
        { id: "INV-3", title: "Market Dip Adjustment", type: "expense", amount: 400, desc: "Stock prices dipped temporarily. Pay RM400 portfolio fee." },
        { id: "INV-4", title: "Co-op Mudharabah Profit", type: "revenue", amount: 1500, desc: "Your school co-op shared annual profits! Collect RM1,500." },
        { id: "INV-5", title: "Green Energy Bond", type: "revenue", amount: 1000, desc: "Solar project payout! Receive RM1,000." }
      ],
      pendapatan: [
        { id: "INC-1", title: "Festival Catering Contract", type: "revenue", amount: 3500, desc: "You catered a community event! Collect RM3,500 from Jurubank." },
        { id: "INC-2", title: "Wholesale Order Payment", type: "revenue", amount: 4200, desc: "A supermarket paid for your products! Collect RM4,200." },
        { id: "INC-3", title: "Best Young Entrepreneur Award", type: "revenue", amount: 5000, desc: "You won a youth business grant! Collect RM5,000." },
        { id: "INC-4", title: "Weekend Pop-Up Sales", type: "revenue", amount: 2800, desc: "Strong weekend sales! Collect RM2,800." },
        { id: "INC-5", title: "Online Store Surge", type: "revenue", amount: 3200, desc: "Online orders doubled! Collect RM3,200." }
      ],
      fitrah: [
        { id: "FIT-1", title: "Shop Utility Bills", type: "expense", amount: 650, desc: "Pay monthly electricity, water & internet bills of RM650." },
        { id: "FIT-2", title: "Staff Wages", type: "expense", amount: 1200, desc: "Pay your helper's weekly wages of RM1,200." },
        { id: "FIT-3", title: "Packaging & Delivery", type: "expense", amount: 450, desc: "Pay RM450 for eco-friendly boxes and courier delivery." },
        { id: "FIT-4", title: "Equipment Maintenance", type: "expense", amount: 800, desc: "Service your shop equipment for RM800." },
        { id: "FIT-5", title: "Advertising & Flyers", type: "expense", amount: 350, desc: "Spend RM350 on flyers and social media ads." }
      ]
    },
    loanRules: {
      name: "Qardhul Hasan (Riba-Free Loan)",
      interestRate: 0,
      maxByCircle: { hasobah: 500, tijarah: 2000, jihad_bisnes: 5000 },
      summary: "Zero-interest (0% riba) emergency loan from the Jurubank when cash runs low. Must be repaid in full for Net Cash."
    },
    tokenColors: [
      { id: "coral", name: "Coral Red", hex: "#f43f5e", emoji: "🦀" },
      { id: "aqua", name: "Dolphin Blue", hex: "#06b6d4", emoji: "🐬" },
      { id: "gold", name: "Starfish Gold", hex: "#f59e0b", emoji: "⭐" },
      { id: "emerald", name: "Sea Turtle", hex: "#10b981", emoji: "🐢" }
    ]
  };
})(window);
