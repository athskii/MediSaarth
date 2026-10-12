import json
import os
from datetime import date, timedelta
from sqlalchemy.orm import Session
from app.models.medicine import Medicine, MedicineBatch


def seed_medicines(db: Session) -> int:
    """Seed medicines and realistic sample batches from medicines_seed.json if catalog is empty."""
    existing_count = db.query(Medicine).count()
    if existing_count > 0:
        return existing_count

    seed_file = os.path.join(os.path.dirname(__file__), "medicines_seed.json")
    if not os.path.exists(seed_file):
        return 0

    with open(seed_file, "r", encoding="utf-8") as f:
        medicines_data = json.load(f)

    today = date.today()
    count = 0

    for item in medicines_data:
        medicine = Medicine(
            id=item.get("id"),
            brand_name=item["brand_name"],
            generic_name=item["generic_name"],
            composition=item["composition"],
            normalized_salt=item["normalized_salt"].lower().strip(),
            dosage_form=item["dosage_form"],
            strength=item["strength"],
            manufacturer=item["manufacturer"],
            mrp=float(item["mrp"]),
            pack_size=item["pack_size"],
            unit_price=float(item["unit_price"]),
            prescription_required=item.get("prescription_required", True),
            schedule_category=item.get("schedule_category", "Schedule H"),
            gtin=item.get("gtin"),
            barcode=item.get("barcode"),
            uses=item["uses"],
            side_effects=item["side_effects"],
            contraindications=item["contraindications"],
            storage_instructions=item.get("storage_instructions", "Store below 25°C in a dry place"),
            is_active=True
        )
        db.add(medicine)
        db.flush()

        # Add realistic batch samples for GS1 QR scanner verification
        if item.get("gtin"):
            # 1. Normal active batch (expires in 1.5 years)
            normal_batch = MedicineBatch(
                medicine_id=medicine.id,
                batch_number=f"BT-{medicine.id[-3:]}-01",
                gtin=item["gtin"],
                expiry_date=today + timedelta(days=540),
                manufacturing_date=today - timedelta(days=90),
                is_recalled=False
            )
            db.add(normal_batch)

            # 2. Add special test batches for specific products:
            if item["id"] == "med-001":  # Augmentin
                # Near-expiry batch (expires in 30 days) to test warning alert
                near_expiry_batch = MedicineBatch(
                    medicine_id=medicine.id,
                    batch_number="AUG-NEAR-EXP",
                    gtin=item["gtin"],
                    expiry_date=today + timedelta(days=30),
                    manufacturing_date=today - timedelta(days=700),
                    is_recalled=False
                )
                db.add(near_expiry_batch)

                # Recalled batch to test counterfeit/recall warning
                recalled_batch = MedicineBatch(
                    medicine_id=medicine.id,
                    batch_number="AUG-RECALLED-99",
                    gtin=item["gtin"],
                    expiry_date=today + timedelta(days=180),
                    manufacturing_date=today - timedelta(days=200),
                    is_recalled=True,
                    recall_reason="Impurity alert: Class II voluntary manufacturer recall."
                )
                db.add(recalled_batch)

            elif item["id"] == "med-004":  # Dolo 650
                # Expired batch (expired 60 days ago) to test safety block
                expired_batch = MedicineBatch(
                    medicine_id=medicine.id,
                    batch_number="DOLO-EXP-001",
                    gtin=item["gtin"],
                    expiry_date=today - timedelta(days=60),
                    manufacturing_date=today - timedelta(days=800),
                    is_recalled=False
                )
                db.add(expired_batch)

        count += 1

    db.commit()
    return count


def seed_interactions(db: Session) -> int:
    """Seed drug-drug interaction matrix from interactions_seed.json if empty."""
    from app.models.interaction import DrugInteraction

    existing_count = db.query(DrugInteraction).count()
    if existing_count > 0:
        return existing_count

    seed_file = os.path.join(os.path.dirname(__file__), "interactions_seed.json")
    if not os.path.exists(seed_file):
        return 0

    with open(seed_file, "r", encoding="utf-8") as f:
        interactions_data = json.load(f)

    count = 0
    for item in interactions_data:
        interaction = DrugInteraction(
            id=item.get("id"),
            drug_a_salt=item["drug_a_salt"].lower().strip(),
            drug_b_salt=item["drug_b_salt"].lower().strip(),
            severity=item["severity"].upper().strip(),
            description=item["description"],
            mechanism=item.get("mechanism"),
            management_advice=item["management_advice"]
        )
        db.add(interaction)
        count += 1

    db.commit()
    return count


def seed_orders(db: Session) -> int:
    """Seed realistic pharmacy fulfillment demo orders if none exist."""
    from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod
    from app.models.user import User

    existing_count = db.query(Order).count()
    if existing_count > 0:
        return existing_count

    patient = db.query(User).filter(User.email == "patient@medisource.com").first()
    patient_id = patient.id if patient else None

    orders_data = [
        {
            "order_number": "ORD-20261011-8841",
            "customer_name": "Rahul Sharma",
            "customer_email": "patient@medisource.com",
            "customer_phone": "+91 98765 43210",
            "shipping_address": "Flat 402, Greenfield Heights, Sector 45, Gurgaon, Haryana 122003",
            "status": OrderStatus.PENDING.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.UPI.value,
            "tracking_number": None,
            "notes": "Urgent antibiotic course. Please verify batch seal before dispatch.",
            "items": [
                {
                    "medicine_id": "med-001",
                    "medicine_name": "Augmentin 625 Duo",
                    "dosage_form": "Tablet",
                    "strength": "625mg",
                    "batch_number": "BT-001-01",
                    "quantity": 2,
                    "unit_price": 201.50,
                },
                {
                    "medicine_id": "med-004",
                    "medicine_name": "Dolo 650",
                    "dosage_form": "Tablet",
                    "strength": "650mg",
                    "batch_number": "BT-004-01",
                    "quantity": 1,
                    "unit_price": 32.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261010-4192",
            "customer_name": "Priya Nair",
            "customer_email": "priya.nair@example.com",
            "customer_phone": "+91 99201 88344",
            "shipping_address": "B-12, Palm Grove Enclave, Indiranagar, Bengaluru, Karnataka 560038",
            "status": OrderStatus.PROCESSING.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.ONLINE.value,
            "tracking_number": "EXP-BLR-90428",
            "notes": "Verified prescription attached. Temperature controlled packaging required.",
            "items": [
                {
                    "medicine_id": "med-007",
                    "medicine_name": "Pan-D",
                    "dosage_form": "Capsule",
                    "strength": "40mg + 30mg",
                    "batch_number": "BT-007-01",
                    "quantity": 3,
                    "unit_price": 198.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261009-3108",
            "customer_name": "Amitabh Sen",
            "customer_email": "amitabh.sen@example.com",
            "customer_phone": "+91 98300 12948",
            "shipping_address": "88/2 Park Street, 3rd Floor, Kolkata, West Bengal 700016",
            "status": OrderStatus.DISPATCHED.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.UPI.value,
            "tracking_number": "BLUEDART-KOL-78129",
            "notes": "Dispatched via BlueDart express courier.",
            "items": [
                {
                    "medicine_id": "med-013",
                    "medicine_name": "Telma 40",
                    "dosage_form": "Tablet",
                    "strength": "40mg",
                    "batch_number": "BT-013-01",
                    "quantity": 2,
                    "unit_price": 145.00,
                },
                {
                    "medicine_id": "med-016",
                    "medicine_name": "Glycomet 500",
                    "dosage_form": "Tablet",
                    "strength": "500mg",
                    "batch_number": "BT-016-01",
                    "quantity": 4,
                    "unit_price": 24.50,
                }
            ]
        },
        {
            "order_number": "ORD-20261007-1055",
            "customer_name": "Sunita Kulkarni",
            "customer_email": "sunita.kulkarni@example.com",
            "customer_phone": "+91 98220 54119",
            "shipping_address": "Row House 7, Nyati Estate, Mohammadwadi, Pune, Maharashtra 411060",
            "status": OrderStatus.DELIVERED.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.COD.value,
            "tracking_number": "DELHIVERY-PUN-33104",
            "notes": "Delivered and cash collected with digital OTP confirmation.",
            "items": [
                {
                    "medicine_id": "med-010",
                    "medicine_name": "Azithral 500",
                    "dosage_form": "Tablet",
                    "strength": "500mg",
                    "batch_number": "BT-010-01",
                    "quantity": 1,
                    "unit_price": 119.50,
                },
                {
                    "medicine_id": "med-019",
                    "medicine_name": "Montair LC",
                    "dosage_form": "Tablet",
                    "strength": "10mg + 5mg",
                    "batch_number": "BT-019-01",
                    "quantity": 2,
                    "unit_price": 185.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261006-0814",
            "customer_name": "Vikram Malhotra",
            "customer_email": "vikram.m@example.com",
            "customer_phone": "+91 97110 33490",
            "shipping_address": "Tower C, Apartment 1102, DLF Phase 5, Gurugram, Haryana 122002",
            "status": OrderStatus.CANCELLED.value,
            "payment_status": PaymentStatus.REFUNDED.value,
            "payment_method": PaymentMethod.ONLINE.value,
            "tracking_number": None,
            "notes": "Customer cancelled before packaging; refund credited to source account.",
            "items": [
                {
                    "medicine_id": "med-001",
                    "medicine_name": "Augmentin 625 Duo",
                    "dosage_form": "Tablet",
                    "strength": "625mg",
                    "batch_number": "BT-001-01",
                    "quantity": 1,
                    "unit_price": 201.50,
                }
            ]
        }
    ]
def seed_stores_and_managers(db: Session) -> int:
    """Seed PMBJP Jan Aushadhi Kendras and retail pharmacies with dedicated manager login accounts."""
    from app.services.store_service import PHARMACY_STORES
    from app.models.store import Store, StoreReservation, ReservationStatus
    from app.models.user import User, UserRole
    from app.utils.security import hash_password

    STORE_MANAGER_CREDENTIALS = {
        "store-mum-01": {"name": "Rajesh Patil (Pharmacist)", "email": "dadar.kendra@medisaarth.com", "phone": "+91 98201 44521"},
        "store-mum-02": {"name": "Suresh Deshmukh (R.Ph)", "email": "kem.kendra@medisaarth.com", "phone": "+91 98192 33410"},
        "store-mum-03": {"name": "Pooja Mehta (Pharmacist)", "email": "bandra.kendra@medisaarth.com", "phone": "+91 98205 88912"},
        "store-mum-04": {"name": "Amit Trivedi (Pharmacist)", "email": "andheri.kendra@medisaarth.com", "phone": "+91 98334 11290"},
        "store-mum-05": {"name": "Karan Johar (Lead Pharmacist)", "email": "apollo.bandra@medisaarth.com", "phone": "+91 98200 44001"},
        "store-mum-06": {"name": "Nilesh Sawant (Chemist)", "email": "medplus.dadar@medisaarth.com", "phone": "+91 98209 11822"},
        "store-mum-07": {"name": "Dr. Rakesh Shah (Pharm.D)", "email": "wellness.mahim@medisaarth.com", "phone": "+91 98204 55190"},
        "store-pun-01": {"name": "Nitin Kulkarni (Pharmacist)", "email": "pune.kendra@medisaarth.com", "phone": "+91 98220 55192"},
        "store-pun-02": {"name": "Vikas Shinde (R.Ph)", "email": "pune.sassoon@medisaarth.com", "phone": "+91 98224 88319"},
        "store-pun-03": {"name": "Meera Joshi (Pharmacist)", "email": "apollo.pune@medisaarth.com", "phone": "+91 98221 44019"},
        "store-del-01": {"name": "Vikram Singh (R.Ph)", "email": "delhi.aiims.kendra@medisaarth.com", "phone": "+91 98112 44901"},
        "store-del-02": {"name": "Sanjay Verma (Pharmacist)", "email": "delhi.cp.kendra@medisaarth.com", "phone": "+91 98119 22108"},
        "store-del-03": {"name": "Rohit Malhotra (Lead Chemist)", "email": "apollo.delhi@medisaarth.com", "phone": "+91 98110 33819"},
        "store-blr-01": {"name": "Anand Gowda (Pharmacist)", "email": "blr.kendra@medisaarth.com", "phone": "+91 98450 11928"},
        "store-blr-02": {"name": "Kavita Rao (R.Ph)", "email": "blr.indiranagar@medisaarth.com", "phone": "+91 98455 33019"},
        "store-blr-03": {"name": "Deepak Hegde (Chemist)", "email": "medplus.blr@medisaarth.com", "phone": "+91 98451 88029"},
    }

    count = 0
    for s_info in PHARMACY_STORES:
        s_id = s_info["id"]
        mgr_info = STORE_MANAGER_CREDENTIALS.get(
            s_id,
            {"name": f"Manager ({s_info['name'][:20]})", "email": f"store.{s_id.replace('-', '.')}@medisaarth.com", "phone": s_info.get("phone")}
        )

        # 1. Ensure User account exists for this store manager
        user = db.query(User).filter(User.email == mgr_info["email"]).first()
        if not user:
            # Check alias
            alt_email = mgr_info["email"].replace("@medisaarth.com", "@medisource.com")
            user = db.query(User).filter(User.email == alt_email).first()

        if not user:
            user = User(
                email=mgr_info["email"],
                password_hash=hash_password("Store@123456"),
                full_name=mgr_info["name"],
                phone_number=mgr_info.get("phone") or s_info.get("phone"),
                role=UserRole.STORE.value,
                is_active=True
            )
            db.add(user)
            db.flush()

        # 2. Ensure Store record exists
        store = db.query(Store).filter(Store.id == s_id).first()
        if not store:
            store = Store(
                id=s_id,
                name=s_info["name"],
                store_type=s_info.get("store_type", "JAN_AUSHADHI"),
                is_jan_aushadhi=s_info.get("is_jan_aushadhi", True),
                is_24x7=s_info.get("is_24x7", False),
                license_number=s_info.get("license_number", f"LIC-{s_id.upper()}"),
                rating=s_info.get("rating", 4.8),
                reviews_count=s_info.get("reviews_count", 150),
                city=s_info.get("city", "Mumbai"),
                locality=s_info.get("locality", "Central"),
                address=s_info.get("address", ""),
                pincode=s_info.get("pincode", "400001"),
                phone=s_info.get("phone", "+91 98201 00000"),
                whatsapp=s_info.get("whatsapp"),
                timings=s_info.get("timings", "8:30 AM – 9:30 PM"),
                latitude=s_info.get("latitude", 19.0760),
                longitude=s_info.get("longitude", 72.8777),
                distance_km=s_info.get("distance_km", 1.0),
                discount_description=s_info.get("discount_description", "Up to 80% subsidized Jan Aushadhi generic pricing"),
                home_delivery=s_info.get("home_delivery", True),
                generic_stock_ratio=s_info.get("generic_stock_ratio", 0.95),
                is_active=True,
                user_id=user.id,
                manager_name=mgr_info["name"],
                manager_email=mgr_info["email"]
            )
            db.add(store)
            count += 1
        else:
            if not store.user_id:
                store.user_id = user.id
                store.manager_name = mgr_info["name"]
                store.manager_email = mgr_info["email"]

    # 3. Seed sample reservations if empty
    res_count = db.query(StoreReservation).count()
    if res_count == 0:
        sample_reservations = [
            {
                "store_id": "store-mum-01",
                "reservation_code": "RES-DADAR-01",
                "medicine_name": "PMBJP Generic Amoxicillin + Clavulanate (625mg)",
                "quantity": 2,
                "patient_name": "Rahul Sharma",
                "patient_phone": "+91 98765 43210",
                "status": ReservationStatus.PENDING.value,
                "is_doctor_referral": False,
                "doctor_registration": None
            },
            {
                "store_id": "store-mum-01",
                "reservation_code": "RES-DADAR-02",
                "medicine_name": "PMBJP Generic Paracetamol 650mg",
                "quantity": 1,
                "patient_name": "Sunita Rao",
                "patient_phone": "+91 98201 11223",
                "status": ReservationStatus.PENDING.value,
                "is_doctor_referral": True,
                "doctor_registration": "MCI-2018-789456"
            },
            {
                "store_id": "store-mum-02",
                "reservation_code": "RES-KEM-01",
                "medicine_name": "PMBJP Generic Pantoprazole + Domperidone (Pan-D Equivalent)",
                "quantity": 3,
                "patient_name": "Priya Nair",
                "patient_phone": "+91 99201 88344",
                "status": ReservationStatus.DISPENSED.value,
                "is_doctor_referral": True,
                "doctor_registration": "MCI-2018-789456"
            },
            {
                "store_id": "store-mum-05",
                "reservation_code": "RES-APOLLO-01",
                "medicine_name": "Augmentin 625 Duo",
                "quantity": 1,
                "patient_name": "Amitabh Sen",
                "patient_phone": "+91 98300 12948",
                "status": ReservationStatus.PENDING.value,
                "is_doctor_referral": True,
                "doctor_registration": "MMC-2015-44219"
            }
        ]
        for r_item in sample_reservations:
            res_obj = StoreReservation(
                store_id=r_item["store_id"],
                reservation_code=r_item["reservation_code"],
                medicine_name=r_item["medicine_name"],
                quantity=r_item["quantity"],
                patient_name=r_item["patient_name"],
                patient_phone=r_item["patient_phone"],
                status=r_item["status"],
                is_doctor_referral=r_item["is_doctor_referral"],
                doctor_registration=r_item["doctor_registration"]
            )
            db.add(res_obj)

    db.commit()
    return count


def seed_orders(db: Session) -> int:
    """Seed realistic pharmacy fulfillment demo orders with store and doctor linkages."""
    from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod
    from app.models.user import User

    existing_count = db.query(Order).count()
    if existing_count > 0:
        return existing_count

    patient = db.query(User).filter(User.email.in_(["patient@medisource.com", "patient@medisaarth.com"])).first()
    patient_id = patient.id if patient else None

    doctor = db.query(User).filter(User.email.in_(["doctor@medisource.com", "doctor@medisaarth.com"])).first()
    doctor_id = doctor.id if doctor else None

    orders_data = [
        {
            "order_number": "ORD-20261011-8841",
            "customer_name": "Rahul Sharma",
            "customer_email": "patient@medisaarth.com",
            "customer_phone": "+91 98765 43210",
            "shipping_address": "Flat 402, Greenfield Heights, Sector 45, Dadar West, Mumbai 400028",
            "store_id": "store-mum-01",
            "store_name": "PMBJP Kendra #1042 — Dadar Jan Aushadhi",
            "order_source": "PATIENT",
            "doctor_id": None,
            "doctor_name": None,
            "doctor_registration": None,
            "status": OrderStatus.PENDING.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.UPI.value,
            "tracking_number": None,
            "notes": "Direct Patient Jan Aushadhi order. Customer requested in-store pickup counter hold.",
            "items": [
                {
                    "medicine_id": "med-001",
                    "medicine_name": "Augmentin 625 Duo",
                    "dosage_form": "Tablet",
                    "strength": "625mg",
                    "batch_number": "BT-001-01",
                    "quantity": 2,
                    "unit_price": 201.50,
                },
                {
                    "medicine_id": "med-004",
                    "medicine_name": "Dolo 650",
                    "dosage_form": "Tablet",
                    "strength": "650mg",
                    "batch_number": "BT-004-01",
                    "quantity": 1,
                    "unit_price": 32.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261010-4192",
            "customer_name": "Priya Nair",
            "customer_email": "priya.nair@example.com",
            "customer_phone": "+91 99201 88344",
            "shipping_address": "Opposite KEM Hospital Gate #2, Dr. E Borges Road, Parel, Mumbai 400012",
            "store_id": "store-mum-02",
            "store_name": "PMBJP Kendra #1189 — KEM Hospital Kendra",
            "order_source": "DOCTOR",
            "doctor_id": doctor_id,
            "doctor_name": "Dr. Ananya Sen, MD",
            "doctor_registration": "MCI-2018-789456",
            "status": OrderStatus.PROCESSING.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.ONLINE.value,
            "tracking_number": "KEM-DISP-90428",
            "notes": "Prescribed & ordered by Dr. Ananya Sen, MD for OPD Patient Priya Nair. Jan Aushadhi generic substitution approved.",
            "items": [
                {
                    "medicine_id": "med-007",
                    "medicine_name": "Pan-D",
                    "dosage_form": "Capsule",
                    "strength": "40mg + 30mg",
                    "batch_number": "BT-007-01",
                    "quantity": 3,
                    "unit_price": 198.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261009-3108",
            "customer_name": "Amitabh Sen",
            "customer_email": "amitabh.sen@example.com",
            "customer_phone": "+91 98300 12948",
            "shipping_address": "Plot 14, Waterfield Road, Bandra West, Mumbai 400050",
            "store_id": "store-mum-05",
            "store_name": "Apollo Pharmacy 24x7 — Bandra Waterfield",
            "order_source": "DOCTOR",
            "doctor_id": doctor_id,
            "doctor_name": "Dr. Ananya Sen, MD",
            "doctor_registration": "MCI-2018-789456",
            "status": OrderStatus.DISPATCHED.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.UPI.value,
            "tracking_number": "BLUEDART-BOM-78129",
            "notes": "Cardiology chronic medication prescription. Dispatched via express courier.",
            "items": [
                {
                    "medicine_id": "med-013",
                    "medicine_name": "Telma 40",
                    "dosage_form": "Tablet",
                    "strength": "40mg",
                    "batch_number": "BT-013-01",
                    "quantity": 2,
                    "unit_price": 145.00,
                },
                {
                    "medicine_id": "med-016",
                    "medicine_name": "Glycomet 500",
                    "dosage_form": "Tablet",
                    "strength": "500mg",
                    "batch_number": "BT-016-01",
                    "quantity": 4,
                    "unit_price": 24.50,
                }
            ]
        },
        {
            "order_number": "ORD-20261007-1055",
            "customer_name": "Sunita Kulkarni",
            "customer_email": "sunita.kulkarni@example.com",
            "customer_phone": "+91 98220 54119",
            "shipping_address": "Fergusson College Road, Deccan Gymkhana, Pune 411004",
            "store_id": "store-pun-01",
            "store_name": "PMBJP Kendra #2011 — FC Road Deccan",
            "order_source": "DOCTOR",
            "doctor_id": None,
            "doctor_name": "Dr. Ramesh Joshi, MD (Internal Medicine)",
            "doctor_registration": "MMC-2016-55192",
            "status": OrderStatus.DELIVERED.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.COD.value,
            "tracking_number": "PUN-JAN-33104",
            "notes": "Direct dispensary collection with doctor's clinical verification seal.",
            "items": [
                {
                    "medicine_id": "med-010",
                    "medicine_name": "Azithral 500",
                    "dosage_form": "Tablet",
                    "strength": "500mg",
                    "batch_number": "BT-010-01",
                    "quantity": 1,
                    "unit_price": 119.50,
                },
                {
                    "medicine_id": "med-019",
                    "medicine_name": "Montair LC",
                    "dosage_form": "Tablet",
                    "strength": "10mg + 5mg",
                    "batch_number": "BT-019-01",
                    "quantity": 2,
                    "unit_price": 185.00,
                }
            ]
        },
        {
            "order_number": "ORD-20261006-0814",
            "customer_name": "Vikram Malhotra",
            "customer_email": "vikram.m@example.com",
            "customer_phone": "+91 97110 33490",
            "shipping_address": "Opposite AIIMS Emergency Gate #2, Sri Aurobindo Marg, New Delhi 110029",
            "store_id": "store-del-01",
            "store_name": "PMBJP Kendra #3014 — AIIMS Gate #2",
            "order_source": "PATIENT",
            "doctor_id": None,
            "doctor_name": None,
            "doctor_registration": None,
            "status": OrderStatus.PENDING.value,
            "payment_status": PaymentStatus.PAID.value,
            "payment_method": PaymentMethod.ONLINE.value,
            "tracking_number": None,
            "notes": "Patient Jan Aushadhi online reservation. Awaiting pharmacist counter review.",
            "items": [
                {
                    "medicine_id": "med-001",
                    "medicine_name": "Augmentin 625 Duo",
                    "dosage_form": "Tablet",
                    "strength": "625mg",
                    "batch_number": "BT-001-01",
                    "quantity": 1,
                    "unit_price": 201.50,
                }
            ]
        }
    ]

    for ord_info in orders_data:
        total = sum(it["quantity"] * it["unit_price"] for it in ord_info["items"])
        order = Order(
            order_number=ord_info["order_number"],
            patient_id=patient_id,
            customer_name=ord_info["customer_name"],
            customer_email=ord_info["customer_email"],
            customer_phone=ord_info["customer_phone"],
            shipping_address=ord_info["shipping_address"],
            store_id=ord_info.get("store_id"),
            store_name=ord_info.get("store_name"),
            order_source=ord_info.get("order_source", "PATIENT"),
            doctor_id=ord_info.get("doctor_id"),
            doctor_name=ord_info.get("doctor_name"),
            doctor_registration=ord_info.get("doctor_registration"),
            status=ord_info["status"],
            payment_status=ord_info["payment_status"],
            payment_method=ord_info["payment_method"],
            total_amount=round(total, 2),
            tracking_number=ord_info["tracking_number"],
            notes=ord_info["notes"]
        )
        db.add(order)
        db.flush()

        for it in ord_info["items"]:
            item = OrderItem(
                order_id=order.id,
                medicine_id=it["medicine_id"],
                medicine_name=it["medicine_name"],
                dosage_form=it["dosage_form"],
                strength=it["strength"],
                batch_number=it["batch_number"],
                quantity=it["quantity"],
                unit_price=it["unit_price"],
                total_price=round(it["quantity"] * it["unit_price"], 2)
            )
            db.add(item)

    db.commit()
    return len(orders_data)


