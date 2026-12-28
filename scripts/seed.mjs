import crypto from "node:crypto";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
});

function hash(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString("hex")}`;
}

const IMG = {
  // Authentic Hogenakkal-specific imagery (generated documentary shots)
  hero: "/images/hogenakkal-falls-panorama.jpg",
  massage: "/images/hogenakkal-massage.jpg",
  food: "/images/hogenakkal-food.jpg",
  // Real coracle boats on the Cauvery (Suhas Hanjar / Pexels)
  coracle: "https://images.pexels.com/photos/37138134/pexels-photo-37138134.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  coracle2: "https://images.pexels.com/photos/37048105/pexels-photo-37048105.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  // Falls gorge / river rapids photography
  gorge: "https://images.pexels.com/photos/2025306/pexels-photo-2025306.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  rapids: "https://images.pexels.com/photos/19776805/pexels-photo-19776805.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  canyon: "https://images.pexels.com/photos/38800791/pexels-photo-38800791.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  river: "https://images.pexels.com/photos/14750401/pexels-photo-14750401.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  cottage1: "https://images.pexels.com/photos/14025910/pexels-photo-14025910.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  cottage2: "https://images.pexels.com/photos/36749692/pexels-photo-36749692.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  cottage3: "https://images.pexels.com/photos/14025911/pexels-photo-14025911.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  room: "https://images.pexels.com/photos/17417644/pexels-photo-17417644.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  massage2: "https://images.pexels.com/photos/37719647/pexels-photo-37719647.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  food2: "https://images.pexels.com/photos/8818723/pexels-photo-8818723.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200",
  // Fish shop imagery
  fishShop: "/images/fish-shop.jpg",
  fishKendai: "/images/fish-kendai.jpg",
  fishPrawn: "/images/fish-prawn.jpg",
};

async function exists(sql, params) {
  const row = await one(sql, params);
  return Boolean(row);
}

async function one(sql, params) {
  const res = await pool.query(sql, params);
  return res.rows[0];
}

async function upsertUser(name, email, password, role, phone) {
  const existing = await one("select id from users where email = $1", [email]);
  if (existing) {
    await pool.query("update users set password_hash = $1 where id = $2", [hash(password), existing.id]);
    return existing.id;
  }
  const row = await one(
    "insert into users (name, email, phone, password_hash, role) values ($1,$2,$3,$4,$5) returning id",
    [name, email, phone, hash(password), role],
  );
  return row.id;
}

async function upsertVendor(payload) {
  const existing = await one("select id from vendors where email = $1", [payload.email]);
  if (existing) return existing.id;
  const row = await one(
    `insert into vendors (user_id, business_name, owner_name, mobile, email, service_type, address, maps_url, photos,
       documents, id_proof, bank, status, billing_model, subscription_status, subscription_started_at,
       subscription_expires_at, approved_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14,$15,$16,$17, now()) returning id`,
    [
      payload.userId,
      payload.businessName,
      payload.ownerName,
      payload.mobile,
      payload.email,
      payload.serviceType,
      payload.address,
      payload.mapsUrl,
      JSON.stringify(payload.photos),
      JSON.stringify([{ label: "Trade licence", url: "verified" }, { label: "Safety certificate", url: "verified" }]),
      JSON.stringify([{ label: "Aadhaar XXXX1234", url: "verified" }]),
      JSON.stringify({ accountName: payload.ownerName, accountNumber: "50100234567890", ifsc: "IDIB000D012", bank: "Indian Bank" }),
      "APPROVED",
      payload.billingModel ?? "PER_BOOKING",
      payload.billingModel === "MONTHLY" ? "ACTIVE" : "INACTIVE",
      payload.billingModel === "MONTHLY" ? new Date() : null,
      payload.billingModel === "MONTHLY" ? new Date(Date.now() + 30 * 86400000) : null,
    ],
  );
  return row.id;
}

async function main() {
  // ---------------------------- users ----------------------------
  const adminId = await upsertUser("Platform Admin", "admin@hogenakkal.travel", "admin123", "SUPER_ADMIN", "+919000012345");
  // Second sign-in for the same admin — the sandbox preview advertises the .in address
  await upsertUser("Platform Admin", "admin@hogenakkal.in", "admin123", "SUPER_ADMIN", "+919000012345");
  const customerId = await upsertUser("Arun Kumar", "customer@hogenakkal.travel", "customer123", "CUSTOMER", "+919000012346");
  const customer2Id = await upsertUser("Priya Raj", "priya@hogenakkal.travel", "customer123", "CUSTOMER", "+919000012347");

  const cottageVendorId = await upsertVendor({
    userId: await upsertUser("Murugan Cottages", "cottage@hogenakkal.travel", "vendor123", "COTTAGE_VENDOR", "+919000020001"),
    businessName: "Murugan Riverside Cottages",
    ownerName: "Murugan S",
    mobile: "+919000020001",
    email: "cottage@hogenakkal.travel",
    serviceType: "COTTAGE",
    address: "Falls Road, Hogenakkal, Dharmapuri 636857",
    mapsUrl: "https://maps.app.goo.gl/hogenakkal",
    photos: [IMG.cottage1, IMG.cottage2],
    billingModel: "MONTHLY",
  });
  const hotelVendorId = await upsertVendor({
    userId: await upsertUser("River Residency", "hotel@hogenakkal.travel", "vendor123", "HOTEL_VENDOR", "+919000020002"),
    businessName: "Hogenakkal River Residency",
    ownerName: "Lakshmi D",
    mobile: "+919000020002",
    email: "hotel@hogenakkal.travel",
    serviceType: "HOTEL",
    address: "Pennagaram Road, Hogenakkal",
    photos: [IMG.room],
  });
  const boatVendorId = await upsertVendor({
    userId: await upsertUser("Kaveri Boat Operators", "boat@hogenakkal.travel", "vendor123", "BOAT_OPERATOR", "+919000020003"),
    businessName: "Kaveri Parisal Owners Union",
    ownerName: "Selvam P",
    mobile: "+919000020003",
    email: "boat@hogenakkal.travel",
    serviceType: "BOAT",
    address: "Coracle Ghat, Hogenakkal",
    photos: [IMG.coracle, IMG.coracle2],
  });
  const massageVendorId = await upsertVendor({
    userId: await upsertUser("Siddha Massage Centre", "massage@hogenakkal.travel", "vendor123", "MASSAGE_PROVIDER", "+919000020004"),
    businessName: "Siddha Oil Massage Centre",
    ownerName: "Karthik R",
    mobile: "+919000020004",
    email: "massage@hogenakkal.travel",
    serviceType: "MASSAGE",
    address: "Main Ghat Road, Hogenakkal",
    photos: [IMG.massage, IMG.massage2],
  });
  const foodVendorId = await upsertVendor({
    userId: await upsertUser("Riverside Kitchen", "food@hogenakkal.travel", "vendor123", "RESTAURANT_VENDOR", "+919000020005"),
    businessName: "Anbu Riverside Kitchen",
    ownerName: "Anbu M",
    mobile: "+919000020005",
    email: "food@hogenakkal.travel",
    serviceType: "RESTAURANT",
    address: "Ghat Road, Hogenakkal",
    photos: [IMG.food, IMG.food2],
  });
  const activityVendorId = await upsertVendor({
    userId: await upsertUser("Hogenakkal Trails", "activity@hogenakkal.travel", "vendor123", "FOOD_PROVIDER", "+919000020006"),
    businessName: "Hogenakkal Trails & Photography",
    ownerName: "Vimal K",
    mobile: "+919000020006",
    email: "activity@hogenakkal.travel",
    serviceType: "ACTIVITY",
    address: "Hogenakkal village",
    photos: [IMG.river],
  });

  // ------------------------ price engine ------------------------
  const pricing = [
    ["BOAT", "Boat & Coracle (unified)", "per boat / hour", 1500, 1000, 4, 5, 5, 30],
    ["MASSAGE", "Oil massage", "per person / 15 min", 400, 300, 1, 5, 5, 30],
    ["COTTAGE", "Cottage", "per night", 2800, 2200, 4, 5, 3, 30],
    ["HOTEL", "Hotel room", "per night", 1800, 1500, 2, 5, 3, 30],
    ["RESTAURANT", "Restaurant food", "per plate", 250, 250, 1, 5, 4, 20],
    ["FOOD_PREPARATION", "Food preparation", "per person", 300, 200, 1, 5, 4, 20],
    ["ACTIVITY", "Tourist activity", "per person", 500, 800, 10, 5, 5, 20],
    ["FISH_SHOP", "Fish shop (per kg)", "per kg", 250, 200, 1, 5, 4, 20],
    ["PLATFORM", "Platform defaults", "global", 0, 0, 0, 5, 3, 30],
  ];
  for (const [type, label, unit, gov, extra, cap, tax, fee, adv] of pricing) {
    await pool.query(
      `insert into service_pricing (service_type, label, unit, government_price, max_vendor_extra, capacity,
         tax_percent, platform_fee_percent, advance_percent, vendor_can_add_extra)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,true)
       on conflict (service_type) do update set government_price = excluded.government_price,
         max_vendor_extra = excluded.max_vendor_extra, tax_percent = excluded.tax_percent,
         platform_fee_percent = excluded.platform_fee_percent, advance_percent = excluded.advance_percent`,
      [type, label, unit, gov, extra, cap, tax, fee, adv],
    );
  }

  // --------------------------- cottages ---------------------------
  const already = await exists("select id from cottages where name = $1", ["Murugan Riverside Cottages"]);
  const cottageId = already
    ? (await one("select id from cottages where name = $1", ["Murugan Riverside Cottages"])).id
    : (
    await one(
      `insert into cottages (vendor_id, name, owner_name, mobile, email, address, maps_url, photos, videos, cottage_count,
         cottage_type, ac_type, max_guests, bed_config, amenities, parking, kitchen, bathroom, check_in_time, check_out_time,
         government_price, vendor_extra, description, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$18,$19,$20,$21,$22,$23,'APPROVED')
       returning id`,
      [
        cottageVendorId,
        "Murugan Riverside Cottages",
        "Murugan S",
        "+919000020001",
        "cottage@hogenakkal.travel",
        "Falls Road, Hogenakkal, Dharmapuri 636857",
        "https://maps.app.goo.gl/hogenakkal",
        JSON.stringify([IMG.cottage1, IMG.cottage2, IMG.cottage3]),
        JSON.stringify([]),
        3,
        "Riverside",
        "AC",
        4,
        "1 Queen + 2 Single",
        JSON.stringify(["River view", "Geyser", "Power backup", "Parking", "Balcony", "Room service"]),
        "Free on-site parking",
        "Shared kitchen on request",
        "Attached western bathroom with geyser",
        "12:00 PM",
        "11:00 AM",
        2800,
        1200,
        "Stone-and-bamboo cottages 200 m from the coracle ghat with river facing sit-outs.",
      ],
    )
    ).id;

  const units = [
    ["101", 4, 4000, 2800, 1200, 4600],
    ["102", 4, 4000, 2800, 1200, 4600],
    ["103", 6, 5200, 3600, 1600, 5900],
  ];
  for (const [num, cap, price, gov, extra, weekend] of units) {
    if (await exists("select id from cottage_units where cottage_id = $1 and unit_number = $2", [cottageId, num])) continue;
    await pool.query(
      `insert into cottage_units (cottage_id, unit_number, capacity, price, government_price, vendor_extra, weekend_price,
         seasonal_price, extra_guest_charge, photos, amenities, ac_type, available)
       values ($1,$2,$3,$4,$5,$6,$7,0,800,$8::jsonb,$9::jsonb,'AC',true)`,
      [
        cottageId,
        num,
        cap,
        price,
        gov,
        extra,
        weekend,
        JSON.stringify([IMG.cottage1, IMG.cottage2]),
        JSON.stringify(["AC", "Geyser", "Balcony", "River view"]),
      ],
    );
  }

  // ---------------------------- hotels ----------------------------
  const hotelExists = await exists("select id from hotels where name = $1", ["Hogenakkal River Residency"]);
  const hotelId = hotelExists
    ? (await one("select id from hotels where name = $1", ["Hogenakkal River Residency"])).id
    : (
    await one(
      `insert into hotels (vendor_id, name, address, maps_url, category, amenities, photos, check_in_time, check_out_time, description, status)
       values ($1,'Hogenakkal River Residency','Pennagaram Road, Hogenakkal','https://maps.app.goo.gl/hotel','Budget',
         $2::jsonb,$3::jsonb,'12:00 PM','11:00 AM','Clean budget hotel 1 km from the falls with hot water and parking.','APPROVED') returning id`,
      [hotelVendorId, JSON.stringify(["WiFi", "Parking", "Hot water", "Restaurant"]), JSON.stringify([IMG.room])],
    )
    ).id;
  if (!hotelExists) {
    await pool.query(
      `insert into hotel_rooms (hotel_id, room_type, capacity, total_rooms, price, government_price, vendor_extra, weekend_price, extra_guest_charge, photos, amenities, available)
       values ($1,'Deluxe Double',2,6,1800,1200,600,2100,500,$2::jsonb,$3::jsonb,true),
              ($1,'Family Room (4 pax)',4,3,3200,2200,1000,3600,700,$2::jsonb,$3::jsonb,true)`,
      [hotelId, JSON.stringify([IMG.room]), JSON.stringify(["AC", "TV", "Hot water"])],
    );
  }

  // ------------- boats: PARISAL ONLY (no motor boats at Hogenakkal) -------------
  // Fixed configuration: 4 members, 45 minutes, ₹1,500 government price per parisal.
  const coracleId = (await exists("select id from boats where name = $1", ["Kaveri Parisal – 4 Seater"]))
    ? (await one("select id from boats where name = $1", ["Kaveri Parisal – 4 Seater"])).id
    : (
    await one(
      `insert into boats (vendor_id, name, service_type, boat_type, capacity, total_units, government_price, vendor_extra, duration_minutes, photos, description, status)
       values ($1,'Kaveri Parisal – 4 Seater','BOAT','Parisal (Coracle) – 4 seater',4,10,1500,0,45,$2::jsonb,
         'Traditional woven bamboo parisal (coracle) rowed by a local boatman. Fixed ride: 4 members, 45 minutes, ₹1,500 per parisal. Hogenakkal has no motor boats.','APPROVED')
       returning id`,
      [boatVendorId, JSON.stringify([IMG.coracle, IMG.coracle2])],
    )
    ).id;
  const boatId = coracleId;

  const massageId = (await exists("select id from massage_services where name = $1", ["Signature Oil Massage"]))
    ? (await one("select id from massage_services where name = $1", ["Signature Oil Massage"])).id
    : (
    await one(
      `insert into massage_services (vendor_id, name, massage_type, duration_minutes, government_price, vendor_extra, slots_per_day, photos, description, status)
       values ($1,'Signature Oil Massage','Oil Massage',30,400,200,12,$2::jsonb,'Traditional siddha oil massage by certified therapists on the riverside ghat.','APPROVED') returning id`,
      [massageVendorId, JSON.stringify([IMG.massage, IMG.massage2])],
    )
    ).id;

  // ---------------------------- food ----------------------------
  const menu = [
    { code: "BREAKFAST", label: "Breakfast (idli, dosa, pongal)", price: 120, perPerson: true },
    { code: "LUNCH", label: "Lunch meals with river fish curry", price: 250, perPerson: true },
    { code: "DINNER", label: "Dinner (kudiraivali rice + curry)", price: 300, perPerson: true },
    { code: "SNACKS", label: "Evening snacks & tea", price: 150, perPerson: true },
  ];
  const foodId = (await exists("select id from food_providers where name = $1", ["Anbu Riverside Kitchen"]))
    ? (await one("select id from food_providers where name = $1", ["Anbu Riverside Kitchen"])).id
    : (
    await one(
      `insert into food_providers (vendor_id, name, service_type, government_price, vendor_extra, photos, menu, description, status)
       values ($1,'Anbu Riverside Kitchen','RESTAURANT',250,150,$2::jsonb,$3::jsonb,'Fresh river fish cooked to order on the riverside.','APPROVED') returning id`,
      [foodVendorId, JSON.stringify([IMG.food, IMG.food2]), JSON.stringify(menu)],
    )
    ).id;
  if (!(await exists("select id from food_providers where name = $1", ["Riverside Live Cooking"]))) {
    await pool.query(
      `insert into food_providers (vendor_id, name, service_type, government_price, vendor_extra, photos, menu, description, status)
       values ($1,'Riverside Live Cooking','FOOD_PREPARATION',300,200,$2::jsonb,$3::jsonb,'Live preparation at your cottage.','APPROVED')`,
      [foodVendorId, JSON.stringify([IMG.food2]), JSON.stringify(menu)],
    );
  }

  // -------------------------- activities --------------------------
  const sightseeingId = (await exists("select id from activities where name = $1", ["Hogenakkal Falls Sightseeing Walk"]))
    ? (await one("select id from activities where name = $1", ["Hogenakkal Falls Sightseeing Walk"])).id
    : (
    await one(
      `insert into activities (vendor_id, name, activity_type, government_price, vendor_extra, duration_minutes, capacity, photos, description, approved, status)
       values ($1,'Hogenakkal Falls Sightseeing Walk','SIGHTSEEING',500,300,120,20,$2::jsonb,'Guided walk covering the falls, gorge viewpoints and hanging bridge.',true,'APPROVED') returning id`,
      [activityVendorId, JSON.stringify([IMG.hero, IMG.gorge])],
    )
    ).id;
  const photoId = (await exists("select id from activities where name = $1", ["Professional Photography Session"]))
    ? (await one("select id from activities where name = $1", ["Professional Photography Session"])).id
    : (
    await one(
      `insert into activities (vendor_id, name, activity_type, government_price, vendor_extra, duration_minutes, capacity, photos, description, approved, status)
       values ($1,'Professional Photography Session','PHOTOGRAPHY',500,500,60,10,$2::jsonb,'60 minute photo session with 30 edited photos.',true,'APPROVED') returning id`,
      [activityVendorId, JSON.stringify([IMG.rapids])],
    )
    ).id;

  // ----------------- billing + government tickets -----------------
  await pool.query(
    `insert into gov_tickets (service_type, label, fee_per_ticket, tickets_per_unit, mandatory, issuing_authority, active)
     values
       ('BOAT_RIDE','Boat / Coracle ride ticket',50,1,true,'Hogenakkal Boat Owners Association',true),
       ('ENTRY_PERMIT','Falls entry permit',30,1,true,'Forest Department, Dharmapuri',true),
       ('VEHICLE_PASS','Vehicle / parking pass',40,1,false,'Hogenakkal Panchayat',true),
       ('CAMERA_FEE','Camera / photography fee',100,1,false,'Forest Department',false)
     on conflict (service_type) do nothing`,
  );

  // ------------------------ cab / pickup-drop ------------------------
  const cabVendorId = await upsertVendor({
    userId: await upsertUser("Hogenakkal Travels", "cab@hogenakkal.travel", "vendor123", "CAB_VENDOR", "+919000020008"),
    businessName: "Hogenakkal Travels",
    ownerName: "Rajendran T",
    mobile: "+919000020008",
    email: "cab@hogenakkal.travel",
    serviceType: "CAB",
    address: "Bus Stand Road, Hogenakkal, Dharmapuri 636857",
    mapsUrl: "https://maps.app.goo.gl/cabstand",
    photos: [IMG.fishShop],
  });
  const cabProviderId = (await exists("select id from cab_providers where business_name = $1", ["Hogenakkal Travels"]))
    ? (await one("select id from cab_providers where business_name = $1", ["Hogenakkal Travels"])).id
    : (
    await one(
      `insert into cab_providers (vendor_id, business_name, owner_name, mobile, address, maps_url, photos, service_area,
         government_price_per_km, vendor_extra_per_km, status, commission_percent)
       values ($1,'Hogenakkal Travels','Rajendran T','+919000020008','Bus Stand Road, Hogenakkal',
         'https://maps.app.goo.gl/cabstand',$2::jsonb,'Hogenakkal, Dharmapuri, Salem, Bengaluru',18,5,'APPROVED',10)
       returning id`,
      [cabVendorId, JSON.stringify([IMG.fishShop])],
    )
    ).id;

  const cabFleet = [
    ["Hatchback", "Maruti Swift", "TN29AB1234", 4, true, 300, 12, 300, 10],
    ["Sedan", "Swift Dzire", "TN29AB5678", 4, true, 400, 15, 300, 10],
    ["SUV", "Toyota Innova", "TN29AB9012", 7, true, 800, 20, 400, 12],
    ["Tempo Traveller", "Force TT 12-str", "TN29AB3456", 12, true, 1500, 26, 500, 12],
  ];
  for (const [vType, model, reg, seats, ac, base, perKm, allowance, commission] of cabFleet) {
    if (await exists("select id from cab_vehicles where registration_number = $1", [reg])) continue;
    await pool.query(
      `insert into cab_vehicles (provider_id, vehicle_type, model, registration_number, seats, ac, base_fare,
         per_km_rate, driver_allowance, photos, available, commission_percent)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'[]'::jsonb,true,$10)`,
      [cabProviderId, vType, model, reg, seats, ac, base, perKm, allowance, commission],
    );
  }

  // --------------------------- fish shops ---------------------------
  const fishVendorId = await upsertVendor({
    userId: await upsertUser("Kaveri Fresh Fish", "fishshop@hogenakkal.travel", "vendor123", "FISH_SHOP_VENDOR", "+919000020007"),
    businessName: "Kaveri Fresh Fish Stall",
    ownerName: "Suresh N",
    mobile: "+919000020007",
    email: "fishshop@hogenakkal.travel",
    serviceType: "FISH_SHOP",
    address: "New Ghat Road, Hogenakkal, Dharmapuri 636857",
    mapsUrl: "https://maps.app.goo.gl/fishstall",
    photos: [IMG.fishShop],
  });
  const fishShopId = (await exists("select id from fish_shops where name = $1", ["Kaveri Fresh Fish Stall"]))
    ? (await one("select id from fish_shops where name = $1", ["Kaveri Fresh Fish Stall"])).id
    : (
    await one(
      `insert into fish_shops (vendor_id, name, owner_name, mobile, address, maps_url, photos, videos, shop_type,
         government_price, vendor_extra, cleaning_service, cutting_service, home_delivery, delivery_charge, min_order_kg,
         amenities, description, status)
       values ($1,'Kaveri Fresh Fish Stall','Suresh N','+919000020007','New Ghat Road, Hogenakkal, Dharmapuri 636857',
         'https://maps.app.goo.gl/fishstall',$2::jsonb,'[]'::jsonb,'Fresh fish stall',250,50,true,true,true,100,0.5,
         $3::jsonb,'Daily Kaveri catch sold by the kilo — cleaned, cut and delivered to your cottage within the hour.','APPROVED')
       returning id`,
      [
        fishVendorId,
        JSON.stringify([IMG.fishShop, IMG.fishKendai]),
        JSON.stringify(["Ice storage", "Live tank", "UPI accepted", "Weighing scale"]),
      ],
    )
    ).id;

  const fishCatalog = [
    ["Kendai (Katla)", "Kendai", "Kaveri speciality", 320, 80, [IMG.fishKendai], "Large carp, best for kuzhambu", false, 60],
    ["Keluthi (Catfish)", "Keluthi", "Kaveri speciality", 400, 100, [IMG.fishShop], "Boneless catfish, prized for fry", false, 25],
    ["Aykura (Murrel)", "Aykura", "Kaveri speciality", 450, 100, [IMG.fishKendai], "Snakehead murrel, firm meat", true, 20],
    ["Rohu", "Rohu", "River fish", 240, 60, [IMG.fishKendai], "Everyday river carp", false, 80],
    ["Mrigal", "Mrigal", "River fish", 230, 60, [IMG.fishShop], "Mild tasting carp", false, 70],
    ["Tilapia", "Tilapia", "River fish", 200, 50, [IMG.fishKendai], "Budget friendly, great for fry", false, 90],
    ["Prawn", "Iral", "Prawn / Shellfish", 500, 150, [IMG.fishPrawn], "Kaveri river prawns", true, 30],
    ["Crab", "Nandu", "Crab", 550, 150, [IMG.fishPrawn], "Live mud crab, cleaned on request", true, 18],
  ];
  // admin force-closes one cottage (separate channel from the vendor switch)
  await pool.query(
    `update cottages set admin_unavailable = true, admin_note = $1, admin_note_at = now() where id = (select max(id) from cottages)`,
    ["Pool maintenance after monsoon — reopening confirmed by admin"],
  );

  // activities commission config
  await pool.query(`update activities set commission_percent = 12 where activity_type = 'SIGHTSEEING'`);
  await pool.query(`update activities set commission_percent = 15 where activity_type = 'PHOTOGRAPHY'`);
  // one activity is switched off by the vendor to demo the availability button
  await pool.query(
    `update activities set temporarily_unavailable = true, unavailable_note = $1,
       unavailable_until = now() + interval '5 days'
     where activity_type = 'PHOTOGRAPHY'`,
    ["River water level high — photography sessions paused"],
  );

  for (const [name, localName, fishType, gov, extra, photos, description, seasonal, stock] of fishCatalog) {
    if (await exists("select id from fish_items where shop_id = $1 and name = $2", [fishShopId, name])) continue;
    await pool.query(
      `insert into fish_items (shop_id, name, local_name, fish_type, government_price, vendor_extra, unit, min_qty,
         available_kg, photos, description, available, seasonal)
       values ($1,$2,$3,$4,$5,$6,'per kg',0.5,$7,$8::jsonb,$9,true,$10)`,
      [fishShopId, name, localName, fishType, gov, extra, stock, JSON.stringify(photos), description, seasonal],
    );
  }

  // ------------------------- package tiers -------------------------
  await pool.query("create unique index if not exists package_tiers_slug_uq on package_tiers (slug)");
  const tierRows = [
    ["Standard", "standard", "Basic accommodation + basic activities", 1],
    ["Premium", "premium", "Better cottage + boat + massage + meals", 2],
    ["Luxury", "luxury", "Premium cottage + private boat + massage + full meals + activities", 3],
    ["Family", "family", "Accommodation + boat + food + activities", 4],
    ["Couple", "couple", "Premium accommodation + private experience + massage + food", 5],
    ["Group", "group", "Multiple cottages + multiple boats + group food + activities", 6],
  ];
  const tierIds = {};
  for (const [name, slug, description, order] of tierRows) {
    const row = await one(
      `insert into package_tiers (name, slug, description, sort_order, active) values ($1,$2,$3,$4,true)
       on conflict (slug) do update set name = excluded.name returning id`,
      [name, slug, description, order],
    );
    if (row) tierIds[name] = row.id;
  }
  for (const [name] of tierRows) {
    if (!tierIds[name]) {
      const found = await one("select id from package_tiers where name = $1", [name]);
      tierIds[name] = found.id;
    }
  }

  // --------------------------- packages ---------------------------
  async function createPackage(pkg) {
    const existing = await one("select id from packages where slug = $1", [pkg.slug]);
    if (existing) return existing.id;
    const row = await one(
      `insert into packages (code, name, slug, short_description, full_description, cover_image, gallery, tier_id, tier_name,
         category, duration_days, duration_nights, max_adults, max_children, pricing_model, components_value, package_price,
         discount, tax_percent, platform_fee_percent, advance_mode, advance_value, cancellation_policy, terms, customizable,
         features, includes, status)
       values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,
         $26::jsonb,$27::jsonb,'PUBLISHED') returning id`,
      [
        pkg.code,
        pkg.name,
        pkg.slug,
        pkg.short,
        pkg.full,
        pkg.cover,
        JSON.stringify(pkg.gallery),
        tierIds[pkg.tier] ?? null,
        pkg.tier,
        pkg.category,
        pkg.days,
        pkg.nights,
        pkg.adults,
        pkg.children,
        pkg.model,
        pkg.components.reduce((s, c) => s + c.unitPrice * c.quantity, 0),
        pkg.price,
        pkg.components.reduce((s, c) => s + c.unitPrice * c.quantity, 0) - pkg.price,
        5,
        3,
        pkg.advanceMode ?? "PERCENT",
        pkg.advanceValue ?? 30,
        "Free cancellation up to 48 hours before check-in; 20% retention thereafter. No refund for no-show.",
        "Carry a valid government photo ID. Advance payment confirms the booking; balance is payable at the venue.",
        true,
        JSON.stringify(pkg.features),
        JSON.stringify(pkg.components.map((c) => c.label)),
      ],
    );
    for (const [i, c] of pkg.components.entries()) {
      await pool.query(
        `insert into package_components (package_id, service_type, ref_id, vendor_id, label, group_name, quantity,
           duration_minutes, day_number, time_slot, unit_price, unit_price_model, required, sort_order)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'PER_BOOKING',true,$12)`,
        [row.id, c.serviceType, c.refId ?? null, c.vendorId ?? null, c.label, c.group, c.quantity, c.duration ?? 0, c.day ?? 1, c.time ?? "10:00 AM", c.unitPrice, i],
      );
    }
    for (const [i, a] of (pkg.addons ?? []).entries()) {
      await pool.query(
        `insert into package_addons (package_id, service_type, ref_id, vendor_id, label, price, price_model, max_quantity, active, sort_order)
         values ($1,$2,$3,$4,$5,$6,$7,$8,true,$9)`,
        [row.id, a.serviceType, a.refId ?? null, a.vendorId ?? null, a.label, a.price, a.model ?? "PER_BOOKING", a.max ?? 5, i],
      );
    }
    return row.id;
  }

  await createPackage({
    code: "HG-STD-01",
    name: "Hogenakkal Standard Day Trip",
    slug: "hogenakkal-standard-day-trip",
    short: "Coracle ride, sightseeing walk and lunch — a perfect day at the falls.",
    full: "Ideal for day travellers. Includes a traditional coracle ride at the falls basin, a guided sightseeing walk and an unlimited lunch meal at a riverside restaurant.",
    cover: IMG.coracle,
    // unified Boat & Coracle category
    gallery: [IMG.gorge, IMG.food],
    tier: "Standard",
    category: "Family",
    days: 1,
    nights: 1,
    adults: 4,
    children: 2,
    model: "FIXED",
    price: 3800,
    components: [
      { serviceType: "BOAT", refId: coracleId, vendorId: boatVendorId, label: "Parisal ride – 45 min (4 members)", group: "Water Activities", quantity: 1, duration: 45, time: "11:00 AM", unitPrice: 1500 },
      { serviceType: "ACTIVITY", refId: sightseeingId, vendorId: activityVendorId, label: "Falls sightseeing walk", group: "Activities", quantity: 1, duration: 120, time: "2:00 PM", unitPrice: 800 },
      { serviceType: "RESTAURANT", refId: foodId, vendorId: foodVendorId, label: "Unlimited lunch meals", group: "Food", quantity: 1, time: "1:00 PM", unitPrice: 2500 },
    ],
    features: [
      { label: "Cottage", value: "—" },
      { label: "Boat", value: "✓" },
      { label: "Massage", value: "—" },
      { label: "Breakfast", value: "—" },
      { label: "Lunch", value: "✓" },
      { label: "Dinner", value: "—" },
      { label: "Activities", value: "Basic" },
      { label: "Photography", value: "—" },
    ],
    addons: [
      { serviceType: "MASSAGE", refId: massageId, vendorId: massageVendorId, label: "Oil massage 30 min", price: 400, model: "PER_PERSON", max: 8 },
      { serviceType: "ACTIVITY", refId: photoId, vendorId: activityVendorId, label: "Photography session", price: 500, model: "PER_BOOKING", max: 2 },
    ],
  });

  const premiumPackageId = await createPackage({
    code: "HG-PREM-01",
    name: "Hogenakkal Premium Family Experience",
    slug: "hogenakkal-premium-family-experience",
    short: "Cottage stay, boat ride, oil massage, traditional meals and sightseeing for 4 people.",
    full: "Our best selling premium bundle. One night in a riverside AC cottage, a one hour boat ride through the gorge, a 30 minute oil massage per person, traditional lunch and dinner plus local sightseeing and photography.",
    cover: IMG.cottage1,
    gallery: [IMG.cottage2, IMG.hero, IMG.massage, IMG.food],
    tier: "Premium",
    category: "Family",
    days: 2,
    nights: 1,
    adults: 4,
    children: 2,
    model: "FIXED",
    price: 9499,
    components: [
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "Premium riverside cottage – 1 night", group: "Accommodation", quantity: 1, time: "12:00 PM", unitPrice: 4000 },
      { serviceType: "BOAT", refId: boatId, vendorId: boatVendorId, label: "Parisal ride – 45 min (4 members)", group: "Water Activities", quantity: 1, duration: 45, time: "2:00 PM", unitPrice: 1500 },
      { serviceType: "MASSAGE", refId: massageId, vendorId: massageVendorId, label: "Oil massage – 30 min per person", group: "Wellness", quantity: 4, duration: 30, time: "4:00 PM", unitPrice: 400 },
      { serviceType: "RESTAURANT", refId: foodId, vendorId: foodVendorId, label: "Traditional lunch + dinner", group: "Food", quantity: 1, time: "1:00 PM", unitPrice: 2000 },
      { serviceType: "ACTIVITY", refId: sightseeingId, vendorId: activityVendorId, label: "Local sightseeing & photography", group: "Activities", quantity: 1, duration: 120, time: "10:00 AM", unitPrice: 1000 },
    ],
    features: [
      { label: "Cottage", value: "✓" },
      { label: "Boat", value: "✓" },
      { label: "Massage", value: "✓" },
      { label: "Breakfast", value: "✓" },
      { label: "Lunch", value: "✓" },
      { label: "Dinner", value: "✓" },
      { label: "Activities", value: "Multiple" },
      { label: "Photography", value: "Optional" },
    ],
    addons: [
      { serviceType: "BOAT", refId: boatId, vendorId: boatVendorId, label: "Extra parisal ride (45 min)", price: 1500, model: "PER_BOOKING", max: 3 },
      { serviceType: "MASSAGE", refId: massageId, vendorId: massageVendorId, label: "Extra massage per person", price: 400, model: "PER_PERSON", max: 8 },
      { serviceType: "RESTAURANT", refId: foodId, vendorId: foodVendorId, label: "Extra dinner", price: 500, model: "PER_PERSON", max: 8 },
      { serviceType: "ACTIVITY", refId: photoId, vendorId: activityVendorId, label: "Photography session", price: 500, model: "PER_BOOKING", max: 2 },
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "Extra cottage night", price: 2000, model: "PER_BOOKING", max: 3 },
    ],
  });

  await createPackage({
    code: "HG-LUX-01",
    name: "Hogenakkal Luxury Couple Retreat",
    slug: "hogenakkal-luxury-couple-retreat",
    short: "Private coracle, premium cottage, couple massage and full board dining.",
    full: "A private, curated experience for couples: premium riverside cottage, private coracle ride at sunrise, couple oil massage, all meals and a professional photography session.",
    cover: IMG.cottage3,
    gallery: [IMG.cottage1, IMG.massage2],
    tier: "Luxury",
    category: "Couple",
    days: 2,
    nights: 2,
    adults: 2,
    children: 0,
    model: "PER_COUPLE",
    price: 12999,
    components: [
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "Premium cottage – 2 nights", group: "Accommodation", quantity: 2, unitPrice: 5200 },
      { serviceType: "BOAT", refId: coracleId, vendorId: boatVendorId, label: "Private parisal ride – 45 min", group: "Water Activities", quantity: 1, duration: 45, time: "7:00 AM", unitPrice: 1800 },
      { serviceType: "MASSAGE", refId: massageId, vendorId: massageVendorId, label: "Couple oil massage – 45 min", group: "Wellness", quantity: 2, duration: 45, time: "5:00 PM", unitPrice: 700 },
      { serviceType: "RESTAURANT", refId: foodId, vendorId: foodVendorId, label: "All meals (breakfast, lunch, dinner)", group: "Food", quantity: 1, unitPrice: 3000 },
      { serviceType: "ACTIVITY", refId: photoId, vendorId: activityVendorId, label: "Professional photography", group: "Activities", quantity: 1, duration: 60, unitPrice: 1500 },
    ],
    features: [
      { label: "Cottage", value: "Premium" },
      { label: "Boat", value: "Private" },
      { label: "Massage", value: "✓" },
      { label: "Breakfast", value: "✓" },
      { label: "Lunch", value: "✓" },
      { label: "Dinner", value: "✓" },
      { label: "Activities", value: "Premium" },
      { label: "Photography", value: "Included" },
    ],
    addons: [
      { serviceType: "ACTIVITY", refId: sightseeingId, vendorId: activityVendorId, label: "Extended sightseeing", price: 800, model: "PER_BOOKING", max: 2 },
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "Extra night", price: 5200, model: "PER_BOOKING", max: 2 },
    ],
  });

  await createPackage({
    code: "HG-GRP-01",
    name: "Hogenakkal Group Getaway (12 pax)",
    slug: "hogenakkal-group-getaway",
    short: "Three cottages, three boats, group dining and sightseeing for up to 12 guests.",
    full: "Designed for friends, families and corporate outings. Three cottages, three boats running together, group lunch and dinner, sightseeing and group photography.",
    cover: IMG.falls,
    gallery: [IMG.cottage2, IMG.food2],
    tier: "Group",
    category: "Group",
    days: 2,
    nights: 1,
    adults: 12,
    children: 4,
    model: "PER_GROUP",
    price: 24000,
    components: [
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "3 cottages – 1 night", group: "Accommodation", quantity: 3, unitPrice: 4000 },
      { serviceType: "BOAT", refId: boatId, vendorId: boatVendorId, label: "3 parisals – 45 min each", group: "Water Activities", quantity: 3, duration: 45, unitPrice: 1500 },
      { serviceType: "MASSAGE", refId: massageId, vendorId: massageVendorId, label: "Oil massage for 12 guests", group: "Wellness", quantity: 12, duration: 30, unitPrice: 400 },
      { serviceType: "RESTAURANT", refId: foodId, vendorId: foodVendorId, label: "Group lunch + dinner", group: "Food", quantity: 1, unitPrice: 6000 },
      { serviceType: "ACTIVITY", refId: sightseeingId, vendorId: activityVendorId, label: "Group sightseeing", group: "Activities", quantity: 1, duration: 120, unitPrice: 1500 },
    ],
    features: [
      { label: "Cottage", value: "✓" },
      { label: "Boat", value: "✓" },
      { label: "Massage", value: "✓" },
      { label: "Breakfast", value: "✓" },
      { label: "Lunch", value: "✓" },
      { label: "Dinner", value: "✓" },
      { label: "Activities", value: "Multiple" },
      { label: "Photography", value: "Optional" },
    ],
    addons: [
      { serviceType: "COTTAGE", refId: cottageId, vendorId: cottageVendorId, label: "Extra cottage", price: 4000, model: "PER_BOOKING", max: 3 },
      { serviceType: "ACTIVITY", refId: photoId, vendorId: activityVendorId, label: "Group photography", price: 1500, model: "PER_BOOKING", max: 2 },
    ],
  });

  // --------------------- website content & images ---------------------
  await pool.query(
    `insert into settings (key, value) values ('site_content', $1::jsonb)
     on conflict (key) do nothing`,
    [
      JSON.stringify({
        hero: {
          image: "/images/hogenakkal-coracle-ride.m4v",
          showFallsAnimation: true,
          badge: { en: "Niagara of India · Dharmapuri, Tamil Nadu", ta: "இந்தியாவின் நயாகரா · தர்மபுரி, தமிழ்நாடு" },
          title: {
            en: "Book your Hogenakkal escape",
            ta: "உங்கள் ஹோகேனக்கல் பயணத்தை முன்பதிவு செய்யுங்கள்",
          },
          subtitle: {
            en: "Choose a coracle ride, a riverside stay and local meals, then reserve them all in one place.",
            ta: "பரிசல் பயணம், ஆற்றங்கரை தங்குமிடம், உள்ளூர் உணவு என அனைத்தையும் ஒரே இடத்தில் தேர்ந்தெடுத்து முன்பதிவு செய்யுங்கள்.",
          },
          ctaPrimary: { en: "Explore packages", ta: "தொகுப்புகளைப் பாருங்கள்" },
          ctaSecondary: { en: "Plan your trip", ta: "பயணத்தைத் திட்டமிடுங்கள்" },
          ctaVendor: { en: "List your cottage / boat", ta: "உங்கள் குடிசை / படகு பட்டியலிடுங்கள்" },
        },
        about: {
          image: "/images/hogenakkal-river-view.jpg",
          title: { en: "Why book with us", ta: "எங்களுடன் ஏன் முன்பதிவு செய்ய வேண்டும்" },
          body: {
            en: "Hogenakkal Tourism is the official marketplace connecting verified local vendors with travellers. Every cottage, boat, massage counter, food stall and fish shop is approved by our admin team before it goes live, and every price is shown as regulated government base price plus approved vendor extra.",
            ta: "ஹோகேனக்கல் சுற்றுலா என்பது சரிபார்க்கப்பட்ட உள்ளூர் விற்பனையாளர்களையும் பயணிகளையும் இணைக்கும் அதிகாரப்பூர்வ சந்தை. ஒவ்வொரு குடிசை, படகு, மசாஜ் மையம், உணவுக் கடை மற்றும் மீன் கடையும் நிர்வாகக் குழுவால் அங்கீகரிக்கப்பட்ட பின்னரே காட்டப்படும்; ஒவ்வொரு விலையும் அரசு அடிப்படை விலை + அங்கீகரிக்கப்பட்ட கூடுதல் என காட்டப்படும்.",
          },
        },
        gallery: [
          { image: "/images/hogenakkal-falls-panorama.jpg", caption: { en: "The Hogenakkal falls", ta: "ஹோகேனக்கல் அருவி" } },
          { image: "/images/hogenakkal-coracle.jpg", caption: { en: "Coracle rides on the Kaveri", ta: "காவிரியில் பரிசல் பயணம்" } },
          { image: "/images/hogenakkal-river-view.jpg", caption: { en: "The Kaveri at Hogenakkal", ta: "ஹோகேனக்கல்லில் காவிரி" } },
        ],
        contact: {
          phone: "+91 90000 12345",
          whatsapp: "+91 90000 12345",
          email: "bookings@hogenakkal.travel",
          address: {
            en: "Hogenakkal Falls Rd, Dharmapuri, Tamil Nadu 636857",
            ta: "ஹோகேனக்கல் அருவி சாலை, தர்மபுரி, தமிழ்நாடு 636857",
          },
        },
        business: {
          defaultTaxPercent: 5,
          defaultPlatformFeePercent: 3,
          defaultAdvancePercent: 30,
          defaultCommissionPercent: 10,
          advanceHoldMinutes: 30,
          cancellationRefundPercent: 80,
          currency: "INR",
        },
      }),
    ],
  );

  // ---------------------------- coupons ----------------------------
  await pool.query(
    `insert into coupons (code, type, value, max_discount, min_amount, usage_limit, active)
     values ('HGPREMIUM','PERCENT',5,500,5000,200,true), ('HGEND10','PERCENT',10,1500,8000,100,true), ('FALLS500','FLAT',500,0,3000,150,true)
     on conflict (code) do nothing`,
  );

  // ------------------------ sample bookings ------------------------
  const existingBooking = await one("select id from bookings where reference = $1", ["HG-DEMO01"]);
  if (!existingBooking) {
    const booking = await one(
      `insert into bookings (reference, type, customer_id, package_id, package_name, service_type, ref_id, service_title,
         check_in, check_out, service_date, adults, children, quantity, regular_value, components_total, addons_total,
         discount, coupon_code, coupon_discount, taxable_amount, tax_amount, platform_fee, total_amount, advance_amount,
         balance_amount, amount_paid, status, itinerary, contact_name, contact_phone, confirmed_at)
       values ('HG-DEMO01','PACKAGE',$1,$2,'Hogenakkal Premium Family Experience','PACKAGE',$2,
         'Hogenakkal Premium Family Experience', current_date, current_date + 1, current_date, 4, 0, 1, 10100, 10100, 0,
         601, null, 0, 9499, 475, 285, 10259, 3078, 7181, 3078, 'CONFIRMED',
         $3::jsonb, 'Arun Kumar', '+919000012346', now()) returning id`,
      [
        customerId,
        premiumPackageId,
        JSON.stringify([
          {
            day: 1,
            title: "Day 1",
            items: [
              { time: "12:00 PM", title: "Check-in cottage" },
              { time: "1:00 PM", title: "Lunch" },
              { time: "2:00 PM", title: "Boat ride" },
              { time: "4:00 PM", title: "Oil massage" },
              { time: "7:30 PM", title: "Dinner" },
            ],
          },
          {
            day: 2,
            title: "Day 2",
            items: [
              { time: "8:00 AM", title: "Breakfast" },
              { time: "10:00 AM", title: "Sightseeing & photography" },
              { time: "11:00 AM", title: "Check-out" },
            ],
          },
        ]),
      ],
    );
    const items = [
      [cottageVendorId, "COTTAGE", cottageId, cottageId, "Premium riverside cottage – 1 night", 4000, 4000, 2800, 1200, null, "12:00 PM", 0, 4],
      [boatVendorId, "BOAT", boatId, null, "Parisal ride – 45 min", 1500, 1500, 1500, 0, null, "2:00 PM", 45, 4],
      [massageVendorId, "MASSAGE", massageId, null, "Oil massage – 30 min per person", 1600, 1600, 960, 640, null, "4:00 PM", 30, 4],
      [foodVendorId, "RESTAURANT", foodId, null, "Traditional lunch + dinner", 2000, 2000, 1200, 800, null, "1:00 PM", 0, 4],
      [activityVendorId, "ACTIVITY", sightseeingId, null, "Local sightseeing & photography", 1000, 1000, 600, 400, null, "10:00 AM", 120, 4],
    ];
    const FEE = 49;
    for (const [vendorId, type, refId, unitId, label, unitPrice, lineTotal, gov, extra, serviceDate, startTime, duration, guests] of items) {
      await pool.query(
        `insert into booking_items (booking_id, reference, vendor_id, service_type, ref_id, unit_id, label, package_name,
           service_date, check_in, check_out, start_time, duration_minutes, quantity, guests, government_base_amount,
           vendor_extra_amount, unit_price, line_total, fee_amount, settlement_amount,
           settlement_status, status, qr_token)
         values ($1,$2,$3,$4,$5,$6,$7,'Hogenakkal Premium Family Experience',
           case when $8::date is null then null else current_date end,
           case when $8::date is null then current_date else null end,
           case when $8::date is null then current_date + 1 else null end,
           $9,$10,1,$11,$12,$13,$14,$15,$16,$17,'PENDING','CONFIRMED',$18)`,
        [
          booking.id,
          `SV-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
          vendorId,
          type,
          refId,
          unitId,
          label,
          serviceDate,
          startTime,
          duration,
          guests,
          gov,
          extra,
          unitPrice,
          lineTotal,
          FEE,
          lineTotal - FEE,
          crypto.randomBytes(12).toString("hex"),
        ],
      );
    }
    await pool.query(
      `insert into payments (reference, booking_id, kind, method, amount, status, gateway_ref)
       values ('PAY-DEMO001',$1,'ADVANCE','UPI',3078,'SUCCESS','MOCK-DEMO01')`,
      [booking.id],
    );
    await pool.query(
      `insert into booking_items (booking_id, reference, vendor_id, service_type, ref_id, unit_id, label, package_name,
         service_date, start_time, duration_minutes, quantity, guests, government_base_amount, vendor_extra_amount,
         unit_price, line_total, fee_amount, settlement_amount, settlement_status, status, qr_token)
       values ($1,$2,$3,'FISH_SHOP',$4,null,'Fresh fish order – Kendai 2 kg + Prawn 1 kg','Fish & picnic add-on',
         current_date,'5:00 PM',0,3,4,890,190,293,1080,49,1031,'DUE','COMPLETED',$5)`,
      [
        booking.id,
        `SV-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
        fishVendorId,
        fishShopId,
        crypto.randomBytes(12).toString("hex"),
      ],
    );
    await pool.query(
      `update bookings set gov_ticket_number = 'GT-HG-DEMO01', gov_ticket_qty = 1, gov_ticket_fee = 50,
         gov_ticket_status = 'ISSUED' where id = $1`,
      [booking.id],
    );

    // one completed item so settlements/report have data
    await pool.query(`update booking_items set status = 'COMPLETED', settlement_status = 'DUE' where booking_id = $1 and service_type = 'BOAT'`, [booking.id]);
  }

  // A booking awaiting advance payment so the hold/confirm flow is visible
  const pendingRef = "HG-HOLD01";
  if (!(await exists("select id from bookings where reference = $1", [pendingRef]))) {
    const hold = await one(
      `insert into bookings (reference, type, customer_id, package_id, package_name, service_type, ref_id, service_title,
         check_in, check_out, service_date, adults, children, quantity, regular_value, components_total, discount,
         taxable_amount, tax_amount, platform_fee, total_amount, advance_amount, balance_amount, amount_paid, status,
         hold_expires_at, itinerary, contact_name, contact_phone)
       values ($1,'PACKAGE',$2,$3,'Hogenakkal Luxury Couple Retreat','PACKAGE',$3,'Hogenakkal Luxury Couple Retreat',
         current_date + 3, current_date + 5, current_date + 3, 2, 0, 1, 21000, 21000, 4000, 17000, 850, 510, 18360, 5508,
         12852, 0, 'PENDING_PAYMENT', now() + interval '30 minutes',
         '[{"day":1,"title":"Day 1","items":[{"time":"12:00 PM","title":"Check-in premium cottage"}]}]'::jsonb,
         'Priya Raj', '+919000012347') returning id`,
      [pendingRef, customer2Id, (await one("select id from packages where slug = 'hogenakkal-luxury-couple-retreat'")).id],
    );
    await pool.query(
      `insert into payments (reference, booking_id, kind, method, amount, status, gateway_ref)
       values ('PAY-HOLD001', $1, 'NONE', 'UPI', 0, 'PENDING', 'AWAITING-ADVANCE')`,
      [hold.id],
    );
  }

  // ---------------------- subscription invoices ----------------------
  const premiumVendor = await one("select id from vendors where billing_model = 'MONTHLY' limit 1");
  if (premiumVendor && !(await exists("select id from subscriptions where vendor_id = $1", [premiumVendor.id]))) {
    await pool.query(
      `insert into subscriptions (vendor_id, plan, amount, status, method, period_start, period_end, reference)
       values ($1,'MONTHLY',99,'ACTIVE','UPI', now() - interval '10 days', now() + interval '20 days', $2)`,
      [premiumVendor.id, `SUB-${Math.random().toString(36).slice(2, 10).toUpperCase()}`],
    );
  }

  console.log("Seed complete: users, vendors, cottages, hotels, boats, massage, food, activities, 4 packages, coupons, demo booking.");
  await pool.end();
}

main().catch(async (error) => {
  console.error(error);
  await pool.end();
  process.exit(1);
});
