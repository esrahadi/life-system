/* How long food keeps, how to wash and store it, and meal-prep plans.
   Times: USDA FSIS FoodKeeper data (with Cornell University & the Food Marketing Institute) and the
   FSIS / FoodSafety.gov cold storage chart and marinating guidance. Washing: FDA "7 tips for cleaning
   fruits and vegetables", University of Minnesota & University of Maine extension.
   Freezer times are for best quality; food kept frozen at −18 °C stays safe. */
const Keep = (() => {
  const U = { d: 1, w: 7, m: 30, y: 365 };
  const UN = { d: ['day', 'days'], w: ['week', 'weeks'], m: ['month', 'months'], y: ['year', 'years'] };

  const WASH = {
    berry: 'Don’t wash until you eat them — water makes them go mouldy faster. Pick out squashed or mouldy ones, keep them in their box in the fridge, then rinse gently under cool running water just before eating.',
    leafy: 'Take off damaged outer leaves. Rinse under running water just before using. If you wash ahead, dry them really well (salad spinner or paper towels) and keep them with a dry paper towel in a bag or box. “Pre-washed” bags don’t need washing.',
    firm: 'Scrub under running water with a clean brush before cutting — even if you’ll peel it, so the knife doesn’t carry dirt inside. Dry with a paper towel.',
    soft: 'Rinse under running water and pat dry with a paper towel, just before eating or cutting.',
    mush: 'Don’t wash before storing. Just before cooking, wipe with a damp paper towel or rinse quickly — never soak them.',
    crucif: 'Just before using, rinse under running water, or swish the florets in a bowl of cool water for 1–2 minutes, then rinse and dry.',
    herb: 'Swish in a bowl of cool water, then dry with paper towels.',
    citrus: 'Rub under running water before cutting or zesting, then dry.',
    melon: 'Scrub the whole rind with a clean brush under running water before cutting.',
    meat: 'Don’t wash raw chicken, meat or fish — it splashes germs around the sink. Pat dry with paper towels if needed, then wash your hands and the board with hot soapy water.',
    egg: 'Don’t wash eggs before storing them.',
    peel: 'No need to wash — peel just before using.'
  };
  const RULES = [
    'Wash with plain cool running water — no soap, vinegar or produce wash needed.',
    'Wash just before eating, not before storing — unless you dry it really well.',
    'Wash your hands for 20 seconds before and after handling food.',
    'Keep raw meat, chicken and fish on the bottom shelf in a closed box.'
  ];
  const MEALPREP = [
    'Cool it fast and put it in the fridge within 2 hours of cooking — within 1 hour on hot days above 32 °C.',
    'One portion per box, with the date written on it.',
    'Thaw frozen portions in the fridge overnight, not on the counter.',
    'Reheat until steaming hot all the way through (74 °C).'
  ];

  // f fridge · p cupboard · z freezer · o after opening · c cooked, in the fridge (days) · cz cooked, in the freezer (0 = freezes badly)
  // mar max days raw in a marinade · fresh = add on the day when it's a raw topping/salad · w wash · s store · prep meal-prep tip
  const CHICKEN_TIP = 'Cooked chicken is safe for 3–4 days in the fridge, but grilled chicken dries out as it sits. For a whole week, grill 2–3 days’ worth and freeze the rest raw, in its marinade, one portion per bag — move one to the fridge the night before and grill it fresh. Raw chicken can stay in a marinade in the fridge for 2 days at most.';
  const K = {
    chicken_raw: { f: [1, 2, 'd'], z: [9, 9, 'm'], mar: 2, c: [3, 4], cz: [4, 6, 'm'], w: 'meat', s: 'Bottom shelf of the fridge, sealed so juices can’t drip. Cook or freeze within 1–2 days.', prep: CHICKEN_TIP },
    chicken_cooked: { f: [3, 4, 'd'], z: [4, 4, 'm'], c: [3, 4], cz: [4, 6, 'm'], s: 'Closed box in the fridge within 2 hours of cooking.', prep: CHICKEN_TIP },
    steak: { f: [3, 5, 'd'], z: [4, 12, 'm'], mar: 5, c: [3, 4], cz: [2, 3, 'm'], w: 'meat', s: 'Bottom shelf of the fridge. Cook or freeze within 3–5 days.', prep: 'Raw steak can sit in a marinade in the fridge for up to 5 days. Once cooked it keeps 3–4 days — slice it just before eating so it stays juicy.' },
    beef_ground90: { f: [1, 2, 'd'], z: [3, 4, 'm'], c: [3, 4], cz: [2, 3, 'm'], w: 'meat', s: 'Bottom shelf of the fridge. Cook or freeze within 1–2 days.', prep: 'Raw mince must be cooked or frozen within 1–2 days. Cooked mince dishes freeze very well.' },
    beef_ground80: { f: [1, 2, 'd'], z: [3, 4, 'm'], c: [3, 4], cz: [2, 3, 'm'], w: 'meat', s: 'Bottom shelf of the fridge. Cook or freeze within 1–2 days.', prep: 'Raw mince must be cooked or frozen within 1–2 days. Cooked mince dishes freeze very well.' },
    salmon: { f: [1, 2, 'd'], z: [2, 3, 'm'], c: [3, 4], cz: [1, 2, 'm'], w: 'meat', s: 'Coldest part of the fridge, sealed. Cook or freeze within 1–2 days.', prep: 'Salmon is best cooked on the day. Raw it keeps 1–2 days in the fridge; cooked, 3–4 days — nice cold in a salad, or reheat gently.' },
    tuna: { p: [3, 3, 'y'], o: [3, 4, 'd'], c: [3, 4], cz: 0, s: 'Cupboard. Once opened, move leftovers into a closed box in the fridge and use within 3–4 days.' },
    egg: { f: [3, 5, 'w'], z: 0, c: [3, 4], cz: [2, 3, 'm'], w: 'egg', s: 'In their carton on a fridge shelf — not in the door, where it’s warmer.', prep: 'Hard-boiled eggs keep 1 week in the fridge. Don’t freeze boiled eggs — the whites go rubbery.' },
    milk_whole: { o: [7, 7, 'd'], z: [3, 3, 'm'], s: 'Back of the fridge, not the door. Use within about a week of opening (check the date). Frozen milk can separate — fine for cooking and smoothies.' },
    milk_2: { o: [7, 7, 'd'], z: [3, 3, 'm'], s: 'Back of the fridge, not the door. Use within about a week of opening (check the date). Frozen milk can separate — fine for cooking and smoothies.' },
    milk_skim: { o: [7, 7, 'd'], z: [3, 3, 'm'], s: 'Back of the fridge, not the door. Use within about a week of opening (check the date). Frozen milk can separate — fine for cooking and smoothies.' },
    greek_yogurt_0: { f: [1, 2, 'w'], z: [1, 2, 'm'], fresh: 1, s: 'Sealed in the fridge; use a clean spoon each time.', prep: 'Add yogurt toppings and yogurt sauces on the day — they can go watery in a prepped box or split when frozen.' },
    greek_yogurt_full: { f: [1, 2, 'w'], z: [1, 2, 'm'], fresh: 1, s: 'Sealed in the fridge; use a clean spoon each time.', prep: 'Add yogurt toppings and yogurt sauces on the day — they can go watery in a prepped box or split when frozen.' },
    yogurt_plain_skim: { f: [1, 2, 'w'], z: [1, 2, 'm'], fresh: 1, s: 'Sealed in the fridge; use a clean spoon each time.' },
    avocado: { f: [3, 4, 'd'], ripen: 1, fresh: 1, w: 'firm', s: 'Ripen on the counter. When it gives a little when pressed, move it to the fridge (3–4 days).', prep: 'Cut avocado turns brown — cut it on the day you eat it.' },
    blueberries: { f: [1, 2, 'w'], z: [8, 12, 'm'], fresh: 1, w: 'berry', s: 'Fridge, in their box, unwashed.' },
    strawberries: { f: [2, 3, 'd'], z: [8, 12, 'm'], fresh: 1, w: 'berry', s: 'Fridge, unwashed, green tops still on. Eat within 2–3 days — buy a box at a time, or buy frozen for smoothies.' },
    mixed_berries: { f: [2, 3, 'd'], z: [8, 12, 'm'], fresh: 1, w: 'berry', s: 'Fridge, unwashed. Raspberries and strawberries last only 2–3 days, blueberries 1–2 weeks — buy a little at a time, or use frozen berries.' },
    kiwi: { f: [3, 6, 'd'], ripen: 1, fresh: 1, w: 'soft', s: 'Ripen on the counter, then fridge.' },
    papaya: { p: [3, 5, 'd'], f: [1, 1, 'w'], z: [6, 8, 'm'], ripen: 1, fresh: 1, w: 'firm', s: 'Ripen on the counter, then fridge. Cut fruit: closed box in the fridge.' },
    mango: { p: [3, 5, 'd'], f: [1, 1, 'w'], z: [6, 8, 'm'], ripen: 1, fresh: 1, w: 'firm', s: 'Ripen on the counter, then fridge. Cut fruit: closed box in the fridge.' },
    watermelon: { f: [3, 4, 'd'], z: [12, 12, 'm'], fresh: 1, w: 'melon', s: 'Whole: room temperature. Once cut: covered in the fridge, 3–4 days.' },
    banana: { f: [3, 3, 'd'], z: [2, 3, 'm'], ripen: 1, fresh: 1, w: 'peel', s: 'Counter, away from other fruit (bananas ripen it). Ripe ones can go in the fridge for 3 days — the skin turns black but the inside is fine. Freeze peeled for smoothies.' },
    apple: { p: [3, 3, 'w'], f: [4, 6, 'w'], fresh: 1, w: 'soft', s: 'Fridge drawer keeps them crisp much longer than the fruit bowl. Keep away from cucumbers and greens.' },
    orange: { p: [10, 10, 'd'], f: [10, 21, 'd'], w: 'citrus', s: 'Fridge drawer lasts longer than the fruit bowl.' },
    lime: { p: [10, 10, 'd'], f: [10, 21, 'd'], w: 'citrus', s: 'Fridge drawer lasts longer than the fruit bowl.' },
    lemon_juice: { f: [6, 6, 'd'], z: [12, 12, 'm'], s: 'Fresh juice: closed jar in the fridge. Freeze extra in an ice-cube tray.' },
    pomegranate: { p: [2, 5, 'd'], f: [1, 3, 'm'], z: [10, 12, 'm'], fresh: 1, w: 'firm', s: 'Whole fruit: fridge for weeks. Freeze extra seeds flat on a tray, then bag them.' },
    dates: { p: [2, 2, 'm'], f: [12, 12, 'm'], z: [1, 2, 'y'], s: 'Airtight box; the fridge keeps them soft for months.' },
    dates_medjool: { p: [2, 2, 'm'], f: [12, 12, 'm'], z: [1, 2, 'y'], s: 'Airtight box; the fridge keeps them soft for months.' },
    spinach: { f: [3, 7, 'd'], z: [10, 12, 'm'], fresh: 1, w: 'leafy', s: 'Fridge drawer with a dry paper towel. Bags: 2 days once opened.', prep: 'Keep salad leaves and dressing apart; dress just before eating. Cooked spinach freezes well.' },
    kale: { f: [3, 5, 'd'], z: [8, 12, 'm'], w: 'leafy', s: 'Fridge drawer, in a bag with a dry paper towel.' },
    lettuce: { f: [7, 14, 'd'], z: 0, fresh: 1, cz: 0, w: 'leafy', s: 'Fridge drawer, in a bag with a dry paper towel.', prep: 'Keep salad leaves and dressing apart; dress just before eating.' },
    moringa: { f: [1, 4, 'd'], w: 'herb', s: 'Fridge, in a bag with a dry paper towel.' },
    sweet_potato: { p: [2, 3, 'w'], c: [3, 4], cz: [1, 2, 'm'], w: 'firm', s: 'Cool, dark, dry place — not the fridge.' },
    sweet_potato_cooked: { f: [3, 4, 'd'], z: [1, 2, 'm'], s: 'Closed box in the fridge.' },
    potato: { p: [1, 2, 'm'], c: [3, 4], cz: 0, w: 'firm', s: 'Cool, dark, dry place — not the fridge, and not next to onions.', prep: 'Cooked potato chunks go watery in the freezer — mashed potato freezes better.' },
    beetroot: { f: [1, 2, 'w'], z: [6, 8, 'm'], w: 'firm', s: 'Cut off the leaves (leave 2–3 cm of stem), keep the roots in the fridge drawer.' },
    tomato: { z: [2, 2, 'm'], fresh: 1, w: 'soft', s: 'Room temperature, out of the sun; eat within about a week once ripe. The fridge spoils the taste — only refrigerate very ripe ones you can’t eat yet.' },
    cucumber: { f: [4, 6, 'd'], z: 0, cz: 0, fresh: 1, w: 'firm', s: 'Fridge, away from tomatoes, apples and bananas.' },
    onion: { p: [1, 1, 'm'], f: [2, 2, 'm'], z: [10, 12, 'm'], w: 'peel', s: 'Cool, dry place with air around it — not in a plastic bag, not next to potatoes. A cut onion goes in a closed box in the fridge.' },
    garlic: { p: [1, 1, 'm'], f: [3, 14, 'd'], w: 'peel', s: 'Whole bulbs in a cool, dry cupboard; separated cloves in the fridge.' },
    carrot: { f: [2, 3, 'w'], z: [10, 12, 'm'], w: 'firm', s: 'Cut off green tops; keep in a bag in the fridge drawer.' },
    broccoli: { f: [3, 5, 'd'], z: [10, 12, 'm'], w: 'crucif', s: 'Fridge drawer, loosely wrapped. To freeze: blanch first.' },
    cauliflower: { f: [3, 5, 'd'], z: [10, 12, 'm'], w: 'crucif', s: 'Fridge drawer, loosely wrapped. To freeze: blanch first.' },
    mushrooms: { f: [3, 7, 'd'], z: [10, 12, 'm'], w: 'mush', s: 'Paper bag in the fridge — plastic makes them slimy.' },
    zucchini: { f: [4, 7, 'd'], z: [10, 12, 'm'], w: 'firm', s: 'Fridge drawer, whole and dry.' },
    red_pepper: { f: [4, 14, 'd'], z: [6, 8, 'm'], w: 'soft', s: 'Fridge drawer, whole and dry.' },
    edamame: { f: [4, 5, 'd'], z: [2, 2, 'y'], c: [3, 4], s: 'Fresh: fridge 4–5 days. Frozen bags keep for ages — cook from frozen.' },
    lentils: { f: [3, 4, 'd'], z: [1, 2, 'm'], c: [3, 4], cz: [1, 2, 'm'], s: 'Cooked: closed box in the fridge.' },
    lentils_dry: { p: [1, 1, 'y'], s: 'Airtight jar in the cupboard.' },
    chickpeas: { f: [3, 4, 'd'], z: [1, 2, 'm'], c: [3, 4], cz: [1, 2, 'm'], s: 'Cooked or from an opened can: closed box in the fridge.' },
    rice_white: { f: [4, 6, 'd'], z: [6, 6, 'm'], c: [4, 6], cz: [6, 6, 'm'], s: 'Cooked: closed box in the fridge.', prep: 'Spread cooked rice out to cool quickly and get it into the fridge within 1–2 hours. Reheat until steaming hot.' },
    rice_brown: { f: [4, 6, 'd'], z: [6, 6, 'm'], c: [4, 6], cz: [6, 6, 'm'], s: 'Cooked: closed box in the fridge.', prep: 'Spread cooked rice out to cool quickly and get it into the fridge within 1–2 hours. Reheat until steaming hot.' },
    quinoa: { f: [6, 7, 'd'], z: [6, 12, 'm'], c: [6, 7], cz: [6, 12, 'm'], s: 'Cooked: closed box in the fridge.' },
    oats: { p: [6, 12, 'm'], c: [3, 4], cz: [1, 2, 'm'], s: 'Airtight container in the cupboard.' },
    oat_flour: { p: [2, 2, 'm'], z: [4, 4, 'm'], s: 'Airtight container; freezer for longer.' },
    flour: { p: [6, 12, 'm'], s: 'Airtight container in the cupboard.' },
    sourdough: { p: [3, 5, 'd'], z: [3, 3, 'm'], s: 'Room temperature in a bread bag or box — the fridge makes bread stale faster. Freeze slices and toast them from frozen.' },
    almonds: { p: [2, 9, 'm'], f: [4, 6, 'm'], z: [6, 12, 'm'], s: 'Airtight jar; the fridge stops them going rancid.' },
    cashews: { p: [2, 9, 'm'], f: [4, 6, 'm'], z: [6, 12, 'm'], s: 'Airtight jar; the fridge stops them going rancid.' },
    macadamia: { p: [2, 9, 'm'], f: [4, 6, 'm'], z: [6, 12, 'm'], s: 'Airtight jar; the fridge stops them going rancid.' },
    pine_nuts: { p: [2, 3, 'w'], f: [3, 3, 'm'], z: [9, 9, 'm'], s: 'They go rancid fast — keep them in the fridge or freezer.' },
    pumpkin_seeds: { p: [6, 6, 'm'], f: [6, 6, 'm'], s: 'Airtight jar.' },
    chia: { p: [18, 18, 'm'], s: 'Airtight jar in the cupboard.' },
    hemp: { s: 'Fridge after opening — they go rancid at room temperature. Check the date on the bag.' },
    peanut_butter: { o: [2, 3, 'm'], s: 'Cupboard; natural peanut butter (just peanuts) goes in the fridge after opening — 3–4 months.' },
    almond_butter: { o: [3, 4, 'm'], s: 'Fridge after opening (like natural peanut butter). Stir the oil back in.' },
    dark_choc: { p: [1, 2, 'y'], s: 'Cool, dry cupboard — the fridge can give it a white bloom.' },
    choc_chips: { p: [1, 2, 'y'], s: 'Cool, dry cupboard.' },
    cocoa: { p: [1, 1, 'y'], s: 'Airtight, dry cupboard.' },
    honey: { p: [2, 2, 'y'], s: 'Cupboard. If it crystallises it’s still fine — stand the jar in warm water.' },
    maple_syrup: { s: 'Cupboard until opened, then the fridge.' },
    vanilla: { o: [12, 12, 'm'], s: 'Cool, dark cupboard, tightly closed.' },
    cinnamon: { p: [3, 4, 'y'], s: 'Tightly closed, away from the stove.' },
    cayenne: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove.' },
    salt: { s: 'Keeps forever in a dry place.' },
    olive_oil: { o: [3, 5, 'm'], s: 'Dark cupboard away from the stove.' },
    black_pepper: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    paprika: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    cumin: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    turmeric: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    ginger_ground: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    garlic_powder: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    onion_powder: { p: [2, 3, 'y'], s: 'Tightly closed, away from the stove and steam.' },
    herbs_dried: { p: [1, 2, 'y'], s: 'Tightly closed jar, away from heat and light.' },
    egg_white: { f: [2, 4, 'd'], z: [12, 12, 'm'], s: 'Separated whites: closed box in the fridge. Cartons of liquid egg white: 1 week unopened, 3 days once opened.' },
    ginger: { f: [2, 3, 'w'], z: [6, 6, 'm'], w: 'peel', s: 'Whole and unpeeled, in a bag in the fridge drawer. Frozen ginger grates easily.' },
    parsley: { f: [7, 10, 'd'], z: [1, 2, 'm'], fresh: 1, w: 'herb', s: 'Wrapped in a slightly damp paper towel, in a closed box or bag in the fridge.' },
    coriander: { f: [7, 10, 'd'], z: [1, 2, 'm'], fresh: 1, w: 'herb', s: 'Wrapped in a slightly damp paper towel, in a closed box or bag in the fridge.' },
    soy_sauce: { p: [3, 3, 'y'], o: [1, 1, 'm'], s: 'Cupboard. Once opened it’s still safe in the cupboard; the fridge keeps the taste best.' },
    vinegar_acv: { p: [2, 2, 'y'], s: 'Cupboard, cap on.' },
    corn_sweet: { f: [1, 2, 'd'], z: [8, 8, 'm'], c: [3, 4], cz: [1, 2, 'm'], w: 'peel', s: 'In its husk in the fridge, and cook it within 1–2 days — it loses its sweetness fast.', prep: 'Grilled or boiled corn keeps 3–4 days in the fridge. Cut the kernels off for bowls and salads.' },
    almond_milk: { o: [7, 10, 'd'], s: 'Shelf-stable cartons: cupboard until opened (check the date). Once opened: closed, in the fridge.' },
    sauerkraut: { p: [12, 18, 'm'], o: [5, 7, 'd'], s: 'Unopened jar or can: cupboard (sauerkraut sold in the fridge stays in the fridge). Once opened: closed jar in the fridge, cabbage under its juice.' },
    coconut_oil: { p: [3, 3, 'y'], s: 'Cupboard (it melts above 24 °C — that’s fine).' },
    cooking_spray: { o: [1, 1, 'y'], s: 'Cupboard, away from heat.' },
    baking_soda: { s: 'Airtight, dry cupboard.' }
  };

  const of = fid => K[fid] || null;
  const fmt = a => { if (!a) return ''; const [x, y, u = 'd'] = a, n = UN[u]; return x === y ? `${x} ${n[x === 1 ? 0 : 1]}` : `${x}–${y} ${n[1]}`; };
  const maxDays = a => a ? a[1] * U[a[2] || 'd'] : null;
  const minDays = a => a ? a[0] * U[a[2] || 'd'] : null;
  const name = fid => { const f = Foods.byId(fid); return f ? f.name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/,.*$/, '').trim() : fid; };
  // how long it keeps once cooked, in the fridge
  const cooked = fid => { const k = of(fid); if (k && k.c) return k.c; const f = Foods.byId(fid); return f && /Meat|Vegetables|Legumes|Dairy|Fruit/.test(f.cat || '') ? [3, 4] : null; };
  const cookedFreeze = fid => { const k = of(fid); if (k && 'cz' in k) return k.cz; const f = Foods.byId(fid); return f && /Meat/.test(f.cat || '') ? [2, 3, 'm'] : [1, 2, 'm']; };
  // short line for lists: the place it keeps longest in day-to-day use
  function chip(fid) {
    const k = of(fid); if (!k) return '';
    if (k.f) return `🧊 ${fmt(k.f)}`;
    if (k.o) return `📦 ${fmt(k.o)} once open`;
    if (k.p) return `🏠 ${fmt(k.p)}`;
    return '';
  }
  // fruit & veg that only last a few days in the fridge: buy a little at a time
  const short = fid => { const k = of(fid), f = Foods.byId(fid); return !!(k && k.f && f && minDays(k.f) <= 3 && !k.ripen && /Fruit|Vegetables/.test(f.cat || '') && fid !== 'watermelon'); };
  // raw meat & fish: cook or freeze within a day or two
  const rawMeat = fid => { const k = of(fid), f = Foods.byId(fid); return !!(k && k.f && f && /Meat/.test(f.cat || '') && maxDays(k.f) <= 2); };

  function wd(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-GB', { weekday: 'short' }); }

  // a meal-prep plan for `portions` portions of recipe r, eaten one a day starting today
  function plan(r, portions) {
    const ing = (r.ingr || []).filter(i => i.fid && Foods.byId(i.fid)).map(i => i.fid);
    const uniq = [...new Set(ing)];
    let lim = null, fz = null;
    for (const fid of uniq) {
      const c = cooked(fid); if (!c) continue;
      if (!lim || c[0] < lim.c[0] || c[0] === lim.c[0] && c[1] < lim.c[1]) lim = { c, fid };
      const z = cookedFreeze(fid);
      if (z && (!fz || maxDays(z) < maxDays(fz.z))) fz = { z, fid };
    }
    const bad = uniq.filter(fid => cookedFreeze(fid) === 0 && cooked(fid));
    const fresh = uniq.filter(fid => (of(fid) || {}).fresh);
    const tips = [...new Set(uniq.map(fid => (of(fid) || {}).prep).filter(Boolean))];
    const N = Math.max(1, Math.round(portions)), keep = lim ? lim.c[0] : null;
    const days = [];
    for (let n = 0; n < Math.min(N, 7); n++) days.push({ day: n === 0 ? 'Today' : wd(n), where: n === 0 ? 'today' : keep == null || n <= keep ? 'fridge' : bad.length ? 'cook' : 'freezer' });
    return { N, lim, keep, fz, bad, fresh, tips, days, fridgeN: days.filter(d => d.where === 'fridge').length, freezeN: days.filter(d => d.where === 'freezer').length, cookAgain: days.findIndex(d => d.where === 'cook') };
  }

  function planHTML(r, portions, full) {
    const P = plan(r, portions);
    if (!P.lim) return `<div class="keepcard"><div class="t">🧊 Keeping it</div><p class="sub">Store it like its ingredients — airtight, cool and dry.</p></div>`;
    const keepTxt = `${fmt(P.lim.c)} in the fridge`;
    let head;
    if (P.N <= 1) head = `Leftovers keep <b>${keepTxt}</b>${P.fz ? `, or <b>${fmt(P.fz.z)}</b> in the freezer` : ''}${P.bad.length ? ` (it doesn’t freeze well because of the ${P.bad.map(name).join(', ').toLowerCase()})` : ''}.`;
    else if (P.N - 1 <= P.keep) head = `All ${P.N} portions are fine in the fridge — it keeps <b>${keepTxt}</b>. Eat the last one by <b>${wd(P.N - 1)}</b>.`;
    else if (!P.bad.length) head = `It keeps <b>${keepTxt}</b>. Keep <b>${P.fridgeN}</b> in the fridge and <b>freeze ${P.freezeN}</b> as soon as they’ve cooled — frozen, they’re best within ${fmt(P.fz.z)}. The night before, move one to the fridge to thaw.`;
    else head = `It keeps <b>${keepTxt}</b> and doesn’t freeze well (${P.bad.map(name).join(', ').toLowerCase()}). Make <b>${P.fridgeN + 1} portions</b> now and cook again on <b>${P.days[P.cookAgain].day}</b> — or freeze it without the ${P.bad.map(name).join(', ').toLowerCase()} and add ${P.bad.length > 1 ? 'them' : 'it'} fresh.`;
    const sched = P.N > 1 ? `<div class="kdays">${P.days.map(d => `<span class="kd ${d.where}"><b>${d.day}</b>${d.where === 'today' ? 'eat' : d.where === 'fridge' ? '🧊 fridge' : d.where === 'freezer' ? '❄️ freezer' : '🍳 cook'}</span>`).join('')}</div>` : '';
    return `<div class="keepcard"><div class="t">🧊 Meal prep & keeping</div>
      <p style="margin:6px 0 8px">${head}</p>${sched}
      ${P.fresh.length ? `<p class="sub" style="margin:8px 0 0">🥗 <b>Add fresh on the day</b> if they’re raw toppings or salad: ${P.fresh.map(name).join(', ').toLowerCase()}.</p>` : ''}
      ${full ? P.tips.map(t => `<p class="sub" style="margin:8px 0 0">💡 ${esc(t)}</p>`).join('') : ''}
      ${full ? `<details class="kmore"><summary>Safe meal prep</summary><ul>${MEALPREP.map(x => `<li>${x}</li>`).join('')}</ul></details>` : ''}
      <button type="button" class="linkbtn" data-keepguide="1" style="margin-top:6px">How long each food keeps →</button></div>`;
  }

  const CATS = ['Meat & fish', 'Dairy & eggs', 'Fruit', 'Vegetables', 'Legumes', 'Bread & grains', 'Nuts & seeds', 'Oils & fats', 'Sweets', 'Spices', 'Other'];
  function entryHTML(fid) {
    const k = of(fid), f = Foods.byId(fid); if (!k || !f) return '';
    const bits = [k.f && `🧊 Fridge <b>${fmt(k.f)}</b>`, k.o && `📦 Opened <b>${fmt(k.o)}</b>`, k.p && `🏠 Cupboard <b>${fmt(k.p)}</b>`, k.z ? `❄️ Freezer <b>${fmt(k.z)}</b>` : k.z === 0 ? '❄️ Don’t freeze' : '', k.mar && `🥣 In a marinade <b>max ${k.mar} days</b>`, k.c && `🍳 Cooked <b>${fmt(k.c)}</b> in the fridge`].filter(Boolean);
    return `<div class="kitem"><div class="t">${esc(f.name)}${short(fid) ? ' <span class="pill warn">buy a little at a time</span>' : ''}</div>
      <div class="kchips">${bits.map(b => `<span>${b}</span>`).join('')}</div>
      ${k.s ? `<p>📍 ${esc(k.s)}</p>` : ''}${k.w && WASH[k.w] ? `<p>🚿 ${esc(WASH[k.w])}</p>` : ''}${k.prep ? `<p>💡 ${esc(k.prep)}</p>` : ''}</div>`;
  }
  function guide(q) {
    const s = String(q || '').trim().toLowerCase();
    const ids = Object.keys(K).filter(id => K[id] && Foods.byId(id) && (!s || Foods.byId(id).name.toLowerCase().includes(s) || (Foods.byId(id).al || '').toLowerCase().includes(s)));
    const by = {}; for (const id of ids) { const c = Foods.byId(id).cat || 'Other'; (by[CATS.includes(c) ? c : 'Other'] = by[CATS.includes(c) ? c : 'Other'] || []).push(id); }
    return CATS.filter(c => by[c]).map(c => `<div class="sec">${c}</div><div class="card kcard">${by[c].map(entryHTML).join('')}</div>`).join('') || '<div class="card"><div class="empty">No food matches that.</div></div>';
  }
  function openGuide(q) {
    openSheet(`<h3>How long food keeps<span class="grow"></span>${CLOSE}</h3>
      <div class="keeprules"><b>Washing & storing — the basics</b><ul>${RULES.map(x => `<li>${x}</li>`).join('')}</ul><b>Meal prep</b><ul>${MEALPREP.map(x => `<li>${x}</li>`).join('')}</ul><p class="sub" style="margin:6px 0 0">Times from the USDA FoodKeeper guide. Freezer times are for best taste — frozen food stays safe longer.</p></div>
      <input class="inp" id="kg-q" placeholder="Search a food, e.g. berries" autocomplete="off" value="${esc(q || '')}" style="margin:10px 0 4px">
      <div id="kg-list">${guide(q)}</div>`);
    const sh = $('#sheet'); if (sh) sh.style.zIndex = '90';   // above Cook mode too
    const box = $('#sheetBox');
    box.oninput = e => { if (e.target.id === 'kg-q') $('#kg-list').innerHTML = guide(e.target.value); };
    box.onclick = e => { if (e.target.closest('[data-sa=close]')) closeSheet(); };
  }

  document.addEventListener('click', e => { const b = e.target.closest('[data-keepguide]'); if (b) { e.preventDefault(); openGuide(b.dataset.q || ''); } });
  return { of, fmt, chip, short, rawMeat, plan, planHTML, guide, openGuide, WASH, RULES, MEALPREP, K, cooked };
})();
