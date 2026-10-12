from typing import List, Dict, Any, Optional
import math
from sqlalchemy.orm import Session
from app.models.medicine import Medicine

# Realistic curated directory of PMBJP Jan Aushadhi Kendras and Licensed Retail Pharmacies
PHARMACY_STORES = [
    # --- MUMBAI ---
    {
        "id": "store-mum-01",
        "name": "PMBJP Kendra #1042 — Dadar Jan Aushadhi",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-MH-MUM-1042",
        "rating": 4.8,
        "reviews_count": 342,
        "city": "Mumbai",
        "locality": "Dadar West",
        "address": "Shop 4, Shardashram Society, Bhavani Shankar Road, Dadar West, Mumbai",
        "pincode": "400028",
        "phone": "+91 98201 44521",
        "whatsapp": "+91 98201 44521",
        "timings": "8:30 AM – 9:30 PM (Mon–Sun)",
        "latitude": 19.0178,
        "longitude": 72.8478,
        "distance_km": 0.8,
        "discount_description": "Up to 80% subsidized Jan Aushadhi generic pricing under BPPI",
        "home_delivery": True,
        "generic_stock_ratio": 0.95
    },
    {
        "id": "store-mum-02",
        "name": "PMBJP Kendra #1189 — KEM Hospital Kendra",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": True,
        "license_number": "PMBJP-MH-MUM-1189",
        "rating": 4.9,
        "reviews_count": 512,
        "city": "Mumbai",
        "locality": "Parel",
        "address": "Opposite KEM Hospital Gate #2, Dr. E Borges Road, Parel, Mumbai",
        "pincode": "400012",
        "phone": "+91 98192 33410",
        "whatsapp": "+91 98192 33410",
        "timings": "Open 24x7 (Round the Clock)",
        "latitude": 19.0024,
        "longitude": 72.8428,
        "distance_km": 1.4,
        "discount_description": "24x7 Emergency Jan Aushadhi generic supply",
        "home_delivery": True,
        "generic_stock_ratio": 0.98
    },
    {
        "id": "store-mum-03",
        "name": "PMBJP Kendra #1324 — Bandra West Kendra",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-MH-MUM-1324",
        "rating": 4.7,
        "reviews_count": 289,
        "city": "Mumbai",
        "locality": "Bandra West",
        "address": "Shop 2, Hill Road, Near Mehboob Studio, Bandra West, Mumbai",
        "pincode": "400050",
        "phone": "+91 98205 88912",
        "whatsapp": "+91 98205 88912",
        "timings": "9:00 AM – 10:00 PM (Daily)",
        "latitude": 19.0544,
        "longitude": 72.8402,
        "distance_km": 2.1,
        "discount_description": "Certified generic formulations direct from NABL-tested batches",
        "home_delivery": True,
        "generic_stock_ratio": 0.92
    },
    {
        "id": "store-mum-04",
        "name": "PMBJP Kendra #1450 — Andheri East Metro",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-MH-MUM-1450",
        "rating": 4.6,
        "reviews_count": 198,
        "city": "Mumbai",
        "locality": "Andheri East",
        "address": "Opposite Andheri Metro Pillar #42, MV Road, Andheri East, Mumbai",
        "pincode": "400069",
        "phone": "+91 98334 11290",
        "whatsapp": "+91 98334 11290",
        "timings": "8:00 AM – 10:00 PM (Daily)",
        "latitude": 19.1197,
        "longitude": 72.8464,
        "distance_km": 3.5,
        "discount_description": "Government approved generic medicines at affordable prices",
        "home_delivery": False,
        "generic_stock_ratio": 0.94
    },
    {
        "id": "store-mum-05",
        "name": "Apollo Pharmacy 24x7 — Bandra Waterfield",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": True,
        "license_number": "MH-MZ2-49102",
        "rating": 4.6,
        "reviews_count": 420,
        "city": "Mumbai",
        "locality": "Bandra West",
        "address": "Plot 14, Waterfield Road, Off Turner Road, Bandra West, Mumbai",
        "pincode": "400050",
        "phone": "+91 22 2640 1928",
        "whatsapp": "+91 98200 44001",
        "timings": "Open 24x7 (All Days)",
        "latitude": 19.0580,
        "longitude": 72.8335,
        "distance_km": 1.9,
        "discount_description": "Branded medicines with optional 15% generic substitution discount",
        "home_delivery": True,
        "generic_stock_ratio": 0.65
    },
    {
        "id": "store-mum-06",
        "name": "MedPlus Chemist — Dadar TT Circle",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": False,
        "license_number": "MH-MZ1-38291",
        "rating": 4.5,
        "reviews_count": 210,
        "city": "Mumbai",
        "locality": "Dadar East",
        "address": "Khodadad Circle, Dr. Ambedkar Road, Dadar East, Mumbai",
        "pincode": "400014",
        "phone": "+91 22 2414 7782",
        "whatsapp": "+91 98209 11822",
        "timings": "8:00 AM – 11:00 PM (Daily)",
        "latitude": 19.0192,
        "longitude": 72.8430,
        "distance_km": 1.1,
        "discount_description": "10% to 20% savings on value generics and branded formulations",
        "home_delivery": True,
        "generic_stock_ratio": 0.70
    },
    {
        "id": "store-mum-07",
        "name": "Wellness Forever 24x7 — Mahim West",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": True,
        "license_number": "MH-MZ1-41928",
        "rating": 4.7,
        "reviews_count": 380,
        "city": "Mumbai",
        "locality": "Mahim West",
        "address": "Lady Jamshedjee Road, Near Citylight Cinema, Mahim West, Mumbai",
        "pincode": "400016",
        "phone": "+91 22 2446 9911",
        "whatsapp": "+91 98204 55190",
        "timings": "Open 24 Hours",
        "latitude": 19.0345,
        "longitude": 72.8415,
        "distance_km": 1.6,
        "discount_description": "Full branded formulary and acute generic alternatives",
        "home_delivery": True,
        "generic_stock_ratio": 0.60
    },

    # --- PUNE ---
    {
        "id": "store-pun-01",
        "name": "PMBJP Kendra #2011 — FC Road Deccan",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-MH-PUN-2011",
        "rating": 4.8,
        "reviews_count": 275,
        "city": "Pune",
        "locality": "Shivajinagar",
        "address": "Fergusson College Road, Near Goodluck Cafe, Deccan Gymkhana, Pune",
        "pincode": "411004",
        "phone": "+91 98220 55192",
        "whatsapp": "+91 98220 55192",
        "timings": "9:00 AM – 9:30 PM",
        "latitude": 18.5186,
        "longitude": 73.8418,
        "distance_km": 1.5,
        "discount_description": "Government subsidized Jan Aushadhi generic medicines",
        "home_delivery": True,
        "generic_stock_ratio": 0.96
    },
    {
        "id": "store-pun-02",
        "name": "PMBJP Kendra #2084 — Sassoon Hospital Campus",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": True,
        "license_number": "PMBJP-MH-PUN-2084",
        "rating": 4.9,
        "reviews_count": 480,
        "city": "Pune",
        "locality": "Station Road",
        "address": "Near OPD Gate, Sassoon General Hospital, Station Road, Pune",
        "pincode": "411001",
        "phone": "+91 98224 88319",
        "whatsapp": "+91 98224 88319",
        "timings": "Open 24x7",
        "latitude": 18.5255,
        "longitude": 73.8710,
        "distance_km": 2.2,
        "discount_description": "24x7 High-volume Jan Aushadhi dispensary",
        "home_delivery": False,
        "generic_stock_ratio": 0.98
    },
    {
        "id": "store-pun-03",
        "name": "Apollo Pharmacy — Viman Nagar",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": True,
        "license_number": "MH-PUN-39102",
        "rating": 4.5,
        "reviews_count": 190,
        "city": "Pune",
        "locality": "Viman Nagar",
        "address": "Shop 3, Clover Park, Opposite Phoenix Marketcity, Viman Nagar, Pune",
        "pincode": "411014",
        "phone": "+91 20 2663 8810",
        "whatsapp": "+91 98221 44019",
        "timings": "Open 24x7",
        "latitude": 18.5679,
        "longitude": 73.9143,
        "distance_km": 4.1,
        "discount_description": "Complete retail inventory with home delivery across Pune East",
        "home_delivery": True,
        "generic_stock_ratio": 0.62
    },

    # --- DELHI NCR ---
    {
        "id": "store-del-01",
        "name": "PMBJP Kendra #3014 — AIIMS Gate #2",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": True,
        "license_number": "PMBJP-DL-DEL-3014",
        "rating": 4.9,
        "reviews_count": 680,
        "city": "Delhi",
        "locality": "Ansari Nagar",
        "address": "Opposite AIIMS Emergency Gate #2, Sri Aurobindo Marg, New Delhi",
        "pincode": "110029",
        "phone": "+91 98112 44901",
        "whatsapp": "+91 98112 44901",
        "timings": "Open 24x7",
        "latitude": 28.5672,
        "longitude": 77.2100,
        "distance_km": 1.2,
        "discount_description": "Comprehensive Jan Aushadhi oncology, cardiac and acute formulary",
        "home_delivery": True,
        "generic_stock_ratio": 0.98
    },
    {
        "id": "store-del-02",
        "name": "PMBJP Kendra #3092 — Connaught Place",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-DL-DEL-3092",
        "rating": 4.7,
        "reviews_count": 310,
        "city": "Delhi",
        "locality": "Connaught Place",
        "address": "M-Block Outer Circle, Near Shankar Market, Connaught Place, New Delhi",
        "pincode": "110001",
        "phone": "+91 98119 22108",
        "whatsapp": "+91 98119 22108",
        "timings": "9:00 AM – 9:00 PM",
        "latitude": 28.6315,
        "longitude": 77.2167,
        "distance_km": 2.8,
        "discount_description": "Central Delhi PMBJP Jan Aushadhi generic outlet",
        "home_delivery": True,
        "generic_stock_ratio": 0.95
    },
    {
        "id": "store-del-03",
        "name": "Apollo Pharmacy 24x7 — Lajpat Nagar II",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": True,
        "license_number": "DL-SZ-29103",
        "rating": 4.6,
        "reviews_count": 290,
        "city": "Delhi",
        "locality": "Lajpat Nagar",
        "address": "Block B, Central Market, Lajpat Nagar II, New Delhi",
        "pincode": "110024",
        "phone": "+91 11 2984 5510",
        "whatsapp": "+91 98110 33819",
        "timings": "Open 24 Hours",
        "latitude": 28.5700,
        "longitude": 77.2430,
        "distance_km": 3.4,
        "discount_description": "Round the clock pharmacy with express delivery",
        "home_delivery": True,
        "generic_stock_ratio": 0.60
    },

    # --- BENGALURU ---
    {
        "id": "store-blr-01",
        "name": "PMBJP Kendra #4018 — Victoria Hospital Campus",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": True,
        "license_number": "PMBJP-KA-BLR-4018",
        "rating": 4.8,
        "reviews_count": 410,
        "city": "Bengaluru",
        "locality": "City Market",
        "address": "Inside Victoria Hospital Premises, Fort, City Market, Bengaluru",
        "pincode": "560002",
        "phone": "+91 98450 11928",
        "whatsapp": "+91 98450 11928",
        "timings": "Open 24x7",
        "latitude": 12.9634,
        "longitude": 77.5750,
        "distance_km": 1.7,
        "discount_description": "Subsidized government generics with 70%+ savings",
        "home_delivery": True,
        "generic_stock_ratio": 0.97
    },
    {
        "id": "store-blr-02",
        "name": "PMBJP Kendra #4092 — Indiranagar 100 Ft Rd",
        "store_type": "JAN_AUSHADHI",
        "is_jan_aushadhi": True,
        "is_24x7": False,
        "license_number": "PMBJP-KA-BLR-4092",
        "rating": 4.7,
        "reviews_count": 230,
        "city": "Bengaluru",
        "locality": "Indiranagar",
        "address": "100 Feet Road, HAL 2nd Stage, Near Doopanahalli, Indiranagar, Bengaluru",
        "pincode": "560038",
        "phone": "+91 98455 33019",
        "whatsapp": "+91 98455 33019",
        "timings": "9:00 AM – 10:00 PM",
        "latitude": 12.9784,
        "longitude": 77.6408,
        "distance_km": 3.2,
        "discount_description": "Clean, air-conditioned Jan Aushadhi generic facility",
        "home_delivery": True,
        "generic_stock_ratio": 0.94
    },
    {
        "id": "store-blr-03",
        "name": "MedPlus Pharmacy — Koramangala 4th Block",
        "store_type": "RETAIL_PHARMACY",
        "is_jan_aushadhi": False,
        "is_24x7": False,
        "license_number": "KA-BLR-49102",
        "rating": 4.5,
        "reviews_count": 215,
        "city": "Bengaluru",
        "locality": "Koramangala",
        "address": "80 Feet Road, Near Sony World Signal, Koramangala 4th Block, Bengaluru",
        "pincode": "560034",
        "phone": "+91 80 2552 1190",
        "whatsapp": "+91 98451 88029",
        "timings": "8:30 AM – 10:30 PM",
        "latitude": 12.9340,
        "longitude": 77.6250,
        "distance_km": 2.9,
        "discount_description": "Prescription fulfillment and certified OTC generics",
        "home_delivery": True,
        "generic_stock_ratio": 0.68
    }
]


def calculate_store_inventory_for_medicine(
    store: Dict[str, Any],
    medicine: Optional[Medicine]
) -> Dict[str, Any]:
    """Calculate realistic live stock, packaging, price and availability for a specific medicine at a store."""
    if not medicine:
        return {
            "stock_status": "IN_STOCK",
            "stock_quantity": 45,
            "branded_available": True,
            "branded_price": 120.0,
            "generic_available": True,
            "generic_name": "Generic Bioequivalent Formulation",
            "generic_price": 32.0,
            "savings_percentage": 73.3,
            "last_restocked": "Today, 08:30 AM",
            "batch_number": "BAT-2026-X49"
        }

    is_jan = store.get("is_jan_aushadhi", False)
    mrp = float(medicine.mrp or 100.0)
    unit_price = float(medicine.unit_price or mrp)

    # Compute Jan Aushadhi generic equivalent price (typically 20% to 30% of branded price)
    generic_price = round(unit_price * 0.28, 2)
    if generic_price < 8.0:
        generic_price = 8.0

    savings = round(unit_price - generic_price, 2)
    savings_pct = round((savings / unit_price) * 100) if unit_price > 0 else 72

    # Deterministic yet diverse stock allocation using hash of store_id + medicine.id
    seed_val = abs(hash(f"{store['id']}:{medicine.id}")) % 100

    if is_jan:
        # Jan Aushadhi Kendras heavily stock generic PMBJP alternatives
        if seed_val < 8:
            stock_status = "LIMITED_STOCK"
            stock_qty = 8 + (seed_val % 7)
        else:
            stock_status = "IN_STOCK"
            stock_qty = 50 + (seed_val % 120)
        
        branded_available = False # PMBJP kendras sell only generic
        generic_available = True
        store_selling_price = generic_price
    else:
        # Retail pharmacies stock branded formulations and some generic options
        if seed_val < 10:
            stock_status = "OUT_OF_STOCK"
            stock_qty = 0
            branded_available = False
            generic_available = False
        elif seed_val < 25:
            stock_status = "LIMITED_STOCK"
            stock_qty = 4 + (seed_val % 8)
            branded_available = True
            generic_available = True
        else:
            stock_status = "IN_STOCK"
            stock_qty = 25 + (seed_val % 80)
            branded_available = True
            generic_available = True
        
        store_selling_price = unit_price

    batch_code = f"CDSCO-{(seed_val * 73) % 900 + 100}"

    return {
        "stock_status": stock_status,
        "stock_quantity": stock_qty,
        "branded_available": branded_available,
        "branded_name": medicine.brand_name,
        "branded_price": unit_price,
        "generic_available": generic_available,
        "generic_name": f"PMBJP Generic {medicine.normalized_salt.title()} ({medicine.strength})",
        "generic_price": generic_price,
        "store_selling_price": store_selling_price,
        "savings_percentage": savings_pct,
        "last_restocked": "Recent Batch",
        "batch_number": batch_code
    }


def get_stores_for_medicine(
    db: Session,
    medicine_id: Optional[str] = None,
    city: Optional[str] = None,
    store_type: Optional[str] = None,
    in_stock_only: bool = False,
    query: Optional[str] = None
) -> Dict[str, Any]:
    """Retrieve filtered stores offering inventory for a specified medicine or generic query."""
    medicine = None
    if medicine_id:
        medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()

    if not medicine and query:
        # Search by brand or salt
        q_clean = query.strip().lower()
        medicine = db.query(Medicine).filter(
            (Medicine.brand_name.ilike(f"%{q_clean}%")) |
            (Medicine.normalized_salt.ilike(f"%{q_clean}%"))
        ).first()

    # Filter stores
    filtered_stores = []
    city_filter = city.strip().lower() if city and city.lower() != "all" else None
    type_filter = store_type.strip().upper() if store_type and store_type.upper() != "ALL" else None

    for store in PHARMACY_STORES:
        if city_filter and store["city"].lower() != city_filter:
            continue
        if type_filter:
            if type_filter == "JAN_AUSHADHI" and not store["is_jan_aushadhi"]:
                continue
            if type_filter == "RETAIL" and store["is_jan_aushadhi"]:
                continue

        inv = calculate_store_inventory_for_medicine(store, medicine)
        if in_stock_only and inv["stock_status"] == "OUT_OF_STOCK":
            continue

        store_entry = dict(store)
        store_entry["inventory"] = inv
        filtered_stores.append(store_entry)

    # Sort so in-stock and Jan Aushadhi kendras come first, then nearest distance
    filtered_stores.sort(
        key=lambda s: (
            0 if s["inventory"]["stock_status"] == "IN_STOCK" else (1 if s["inventory"]["stock_status"] == "LIMITED_STOCK" else 2),
            0 if s["is_jan_aushadhi"] else 1,
            s["distance_km"]
        )
    )

    available_count = sum(1 for s in filtered_stores if s["inventory"]["stock_status"] in ["IN_STOCK", "LIMITED_STOCK"])
    jan_count = sum(1 for s in filtered_stores if s["is_jan_aushadhi"] and s["inventory"]["stock_status"] in ["IN_STOCK", "LIMITED_STOCK"])

    return {
        "medicine": {
            "id": medicine.id if medicine else None,
            "brand_name": medicine.brand_name if medicine else (query or "All Medicines"),
            "generic_name": medicine.generic_name if medicine else "PMBJP Jan Aushadhi Formulary",
            "composition": medicine.composition if medicine else "Standard Pharmacopoeial Salts",
            "strength": medicine.strength if medicine else "",
            "mrp": medicine.mrp if medicine else 100.0,
            "unit_price": medicine.unit_price if medicine else 100.0,
        } if (medicine or query) else None,
        "total_stores_found": len(filtered_stores),
        "in_stock_stores_count": available_count,
        "jan_aushadhi_kendras_in_stock": jan_count,
        "stores": filtered_stores
    }
