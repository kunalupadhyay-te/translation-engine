"""
Seed the database with sample data for all 4 launch cities.
Run: python seed.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from datetime import datetime, timedelta
from database import SessionLocal, engine
from models import (
    Base, User, Organization, Resource, UserRole, ResourceType, OrgStatus,
    Meeting, MeetingParticipant, SharedSummary,
    MeetingType, MeetingSource, MeetingStatus, ParticipantRole,
)
from auth import hash_password, generate_avatar

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # ── Platform admin ──────────────────────────────────────────────────
        if not db.query(User).filter(User.email == "admin@translationengine.in").first():
            initials, color = generate_avatar("Platform Admin")
            admin = User(
                email="admin@translationengine.in",
                hashed_password=hash_password("Admin@1234"),
                full_name="Platform Admin",
                role=UserRole.platform_admin,
                city="Ahmedabad",
                avatar_initials=initials,
                avatar_color=color,
                is_verified=True,
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
            print("✓ Platform admin created")

        # ── Organizations ────────────────────────────────────────────────────
        orgs_data = [
            # Ahmedabad
            dict(name="IIM Ahmedabad CIIE.CO", description="Premier deeptech and startup accelerator at IIM Ahmedabad. One of India's top innovation hubs.", website="https://ciie.co", org_type="Accelerator/University", city="Ahmedabad", contact_email="info@ciie.co"),
            dict(name="PDPU Innovation & Incubation Centre", description="Petroleum University innovation centre focused on energy, sustainability, and materials deeptech.", website="https://pdpu.ac.in", org_type="University", city="Ahmedabad", contact_email="iic@pdpu.ac.in"),
            dict(name="Adani Enterprises Innovation Lab", description="Corporate pilot and testing ground for energy, logistics, and infrastructure deeptech.", website="https://adani.com", org_type="Corporate", city="Ahmedabad", contact_email="innovation@adani.com"),
            dict(name="Gujarat Biotechnology Research Centre", description="State-funded biotech research facility with GMP labs and pilot-scale fermentation.", website="https://gbrc.gujarat.gov.in", org_type="Government Research", city="Ahmedabad", contact_email="contact@gbrc.gujarat.gov.in"),
            # Bangalore
            dict(name="IISc Society for Innovation and Development", description="Technology licensing and commercialization office of IISc Bangalore.", website="https://sid.iisc.ac.in", org_type="University", city="Bangalore", contact_email="sid@iisc.ac.in"),
            dict(name="Bosch India Engineering Centre", description="Bosch's largest R&D centre outside Germany. Runs pilot programs for mobility, IoT, and manufacturing deeptech.", website="https://bosch.in", org_type="Corporate", city="Bangalore", contact_email="india.rd@bosch.com"),
            dict(name="NASSCOM DeepTech Club", description="Network of deeptech startups and corporates. Facilitates pilot partnerships and investor connections.", website="https://nasscom.in/deeptech", org_type="Industry Body", city="Bangalore", contact_email="deeptech@nasscom.in"),
            dict(name="IndiaBioscience Hub", description="National hub for life sciences and biotech. Provides shared lab infrastructure and industry connections.", website="https://indiabioscience.org", org_type="Research Hub", city="Bangalore", contact_email="hub@indiabioscience.org"),
            # Delhi
            dict(name="IIT Delhi Foundation for Innovation & Technology Transfer", description="FITT manages commercialization of IIT Delhi's research, runs labs open to startups.", website="https://fitt-iitd.org", org_type="University", city="Delhi", contact_email="fitt@admin.iitd.ac.in"),
            dict(name="DRDO Technology Management", description="Access to defence research facilities and pilot programs for dual-use deeptech.", website="https://drdo.gov.in", org_type="Government", city="Delhi", contact_email="tech@drdo.gov.in"),
            dict(name="Bharat Petroleum Innovation Centre", description="Corporate pilot programs for energy transition, biofuels, and sustainable materials.", website="https://bharatpetroleum.in", org_type="Corporate", city="Delhi", contact_email="innovation@bharatpetroleum.in"),
            dict(name="Delhi i-Hub Foundation (IIT Delhi)", description="NM-ICPS technology innovation hub for AI, data science and cybersecurity deeptech.", website="https://ihub.iitd.ac.in", org_type="Technology Hub", city="Delhi", contact_email="info@ihub.iitd.ac.in"),
            # Pune
            dict(name="CSIR-NCL Innovation Centre", description="National Chemical Laboratory's startup and commercialization hub. World-class analytical and process chemistry facilities.", website="https://ncl-india.org", org_type="Government Research", city="Pune", contact_email="innovation@ncl-india.org"),
            dict(name="Pune iStart Incubator (Tata Motors)", description="Tata Motors' deeptech incubator for automotive, mobility, and materials innovation.", website="https://tatamotors.com", org_type="Corporate", city="Pune", contact_email="istart@tatamotors.com"),
            dict(name="Persistent Systems Research Labs", description="IT and semiconductor research. Offers pilot programs for AI, ML, and edge computing startups.", website="https://persistent.com", org_type="Corporate", city="Pune", contact_email="research@persistent.com"),
            dict(name="Savitribai Phule Pune University Tech Transfer", description="University tech transfer office with connections to 600+ affiliated colleges and industry.", website="https://unipune.ac.in", org_type="University", city="Pune", contact_email="techtransfer@unipune.ac.in"),
        ]

        created_orgs = {}
        for od in orgs_data:
            existing = db.query(Organization).filter(Organization.name == od["name"]).first()
            if not existing:
                org = Organization(**od, status=OrgStatus.verified)
                db.add(org)
                db.commit()
                db.refresh(org)
                created_orgs[od["name"]] = org
                print(f"  ✓ Org: {od['name']}")
            else:
                created_orgs[od["name"]] = existing

        # ── Org admin users ──────────────────────────────────────────────────
        admins_data = [
            dict(email="admin@ciie.co", full_name="Vikram Nair", city="Ahmedabad", org="IIM Ahmedabad CIIE.CO"),
            dict(email="admin@pdpu.ac.in", full_name="Priya Mehta", city="Ahmedabad", org="PDPU Innovation & Incubation Centre"),
            dict(email="admin@adani-innovation.com", full_name="Rahul Shah", city="Ahmedabad", org="Adani Enterprises Innovation Lab"),
            dict(email="admin@gbrc.gov.in", full_name="Dr. Sneha Patel", city="Ahmedabad", org="Gujarat Biotechnology Research Centre"),
            dict(email="admin@sid.iisc.ac.in", full_name="Prof. Rajan Kumar", city="Bangalore", org="IISc Society for Innovation and Development"),
            dict(email="admin@bosch-india.com", full_name="Anjali Subramaniam", city="Bangalore", org="Bosch India Engineering Centre"),
            dict(email="admin@nasscom-dt.in", full_name="Karthik Iyer", city="Bangalore", org="NASSCOM DeepTech Club"),
            dict(email="admin@fitt-iitd.org", full_name="Dr. Meena Sharma", city="Delhi", org="IIT Delhi Foundation for Innovation & Technology Transfer"),
            dict(email="admin@drdo-tech.in", full_name="Col. Arun Verma", city="Delhi", org="DRDO Technology Management"),
            dict(email="admin@ncl-innovation.in", full_name="Dr. Sunita Kulkarni", city="Pune", org="CSIR-NCL Innovation Centre"),
            dict(email="admin@tata-istart.com", full_name="Amit Deshmukh", city="Pune", org="Pune iStart Incubator (Tata Motors)"),
        ]

        for ad in admins_data:
            if not db.query(User).filter(User.email == ad["email"]).first():
                org = created_orgs.get(ad["org"])
                initials, color = generate_avatar(ad["full_name"])
                u = User(
                    email=ad["email"],
                    hashed_password=hash_password("OrgAdmin@1234"),
                    full_name=ad["full_name"],
                    role=UserRole.org_admin,
                    city=ad["city"],
                    avatar_initials=initials,
                    avatar_color=color,
                    organization_id=str(org.id) if org else None,
                    is_verified=True,
                )
                db.add(u)
        db.commit()
        print("✓ Org admin users created")

        # ── Resources ────────────────────────────────────────────────────────
        resources_data = [
            # ── AHMEDABAD ────────────────────────────────────────────────────
            dict(title="Shared Analytical Lab Suite", description="Access to CIIE.CO's fully equipped analytical lab: HPLC, GC-MS, UV-Vis, FTIR, and particle size analyzers. Ideal for chemical and materials startups needing validation data for pilots or investor decks.", resource_type=ResourceType.infra, city="Ahmedabad", location_detail="IIM Ahmedabad Campus, Vastrapur", tags=["Chemistry", "Materials", "Analytical"], capacity_description="20 slots/month", org="IIM Ahmedabad CIIE.CO"),
            dict(title="Cleanroom Fabrication Facility", description="Class 1000 cleanroom with lithography and thin-film deposition equipment. Suitable for semiconductor, MEMS, and photonics prototyping.", resource_type=ResourceType.infra, city="Ahmedabad", location_detail="PDPU Campus, Gandhinagar", tags=["Semiconductor", "MEMS", "Photonics"], capacity_description="8 slots/month", org="PDPU Innovation & Incubation Centre"),
            dict(title="Pilot-Scale Biofermentation Suite", description="10L to 200L bioreactor systems with full GMP documentation support. Perfect for synthetic biology, pharma, and agri-biotech startups proving scale-up feasibility.", resource_type=ResourceType.infra, city="Ahmedabad", location_detail="GBRC, Science City Road, Ahmedabad", tags=["Biotech", "Fermentation", "GMP", "Pharma"], capacity_description="6 slots/month", org="Gujarat Biotechnology Research Centre"),
            dict(title="Smart Grid & Energy Storage Pilot", description="Adani's live industrial grid testbed in Mundra. Seeking startups with grid optimization, energy storage, or demand response solutions for 3-month paid pilots.", resource_type=ResourceType.partner, city="Ahmedabad", location_detail="Mundra Industrial Complex (remote coordination from Ahmedabad)", tags=["Energy", "Grid", "Storage", "IoT"], capacity_description="2 startups", org="Adani Enterprises Innovation Lab"),
            dict(title="Green Hydrogen Production Challenge", description="PDPU and Gujarat government seek breakthrough electrolyzer or hydrogen storage technologies. ₹1.5 Cr in proof-of-concept funding available for selected teams.", resource_type=ResourceType.problem, city="Ahmedabad", grant_amount="₹1.5 Cr", tags=["Hydrogen", "Energy", "Electrochemistry"], capacity_description="2 teams", org="PDPU Innovation & Incubation Centre"),
            dict(title="Textile Industry Wastewater Treatment", description="Gujarat's textile belt generates 400M litres/day of effluent. Need novel physical, chemical, or bio-treatment process that can be retrofitted to existing CETP infrastructure at <₹50/KL.", resource_type=ResourceType.problem, city="Ahmedabad", grant_amount="₹80 Lakh pilot grant", tags=["Water", "Textiles", "Environmental", "Chemistry"], capacity_description="Open call", org="IIM Ahmedabad CIIE.CO"),
            dict(title="Dr. Manish Patel — Materials & Polymer Science", description="IIT Gandhinagar faculty with 15+ years in advanced polymers and composites. Advises deeptech startups on material selection, testing strategy, and IP filing. Available for fractional advisory.", resource_type=ResourceType.expert, city="Ahmedabad", location_detail="IIT Gandhinagar / Virtual", tags=["Polymers", "Composites", "Materials", "IP"], capacity_description="6 hrs/month", org="PDPU Innovation & Incubation Centre"),
            dict(title="Anita Krishnan — Deeptech VC & Commercialization", description="Former CIIE partner, now angel investor. Helps founders structure technology licensing deals, approach strategic investors, and navigate government grant applications.", resource_type=ResourceType.expert, city="Ahmedabad", location_detail="Ahmedabad / Virtual", tags=["Fundraising", "Licensing", "Grants", "Strategy"], capacity_description="4 hrs/month", org="IIM Ahmedabad CIIE.CO"),

            # ── BANGALORE ───────────────────────────────────────────────────
            dict(title="IISc Nanoscience & Engineering Labs", description="Access to IISc's world-class nano and materials characterization suite: TEM, SEM-FIB, AFM, Raman, XPS. Ideal for semiconductor, battery, and advanced materials startups.", resource_type=ResourceType.infra, city="Bangalore", location_detail="IISc Main Campus, Malleshwaram", tags=["Nanoscience", "Materials", "Characterization", "Semiconductor"], capacity_description="15 slots/month", is_remote=False, org="IISc Society for Innovation and Development"),
            dict(title="High-Performance Computing Cluster", description="IISc's 2000+ core HPC cluster for computational chemistry, fluid dynamics (CFD), machine learning model training, and drug discovery workloads.", resource_type=ResourceType.infra, city="Bangalore", location_detail="IISc / Remote access", is_remote=True, tags=["HPC", "AI/ML", "CFD", "Computational"], capacity_description="Subscription-based", org="IISc Society for Innovation and Development"),
            dict(title="Automotive Sensor & ECU Testing Lab", description="Bosch's test infrastructure for automotive sensors, ECUs, and embedded systems. Includes HIL (hardware-in-the-loop) simulation rigs for ADAS and EV powertrain components.", resource_type=ResourceType.infra, city="Bangalore", location_detail="Bosch India Engineering Centre, Koramangala", tags=["Automotive", "Sensors", "ADAS", "EV", "Embedded"], capacity_description="4 startup slots", org="Bosch India Engineering Centre"),
            dict(title="Predictive Maintenance AI Integration Pilot", description="Deploy your AI/ML solution on Bosch's live manufacturing lines at Nashik/Jaipur plants. Access to 3M+ sensor data points, full integration support, and a defined 3-month evaluation period.", resource_type=ResourceType.partner, city="Bangalore", location_detail="Bosch Plants (Nashik/Jaipur) + remote Bangalore coordination", tags=["AI/ML", "Manufacturing", "Predictive Maintenance", "Industry 4.0"], capacity_description="1 startup", org="Bosch India Engineering Centre"),
            dict(title="Drug-Resistant Pathogen Rapid Diagnostics", description="ICMR and IndiaBioscience challenge: develop point-of-care AMR diagnostics for Klebsiella, MRSA, and drug-resistant TB. Must give results in <2 hours, cost <₹300/test, and work without cold chain.", resource_type=ResourceType.problem, city="Bangalore", grant_amount="₹2 Cr total grants", tags=["Diagnostics", "AMR", "Healthcare", "Biotech"], capacity_description="Open call", org="IndiaBioscience Hub"),
            dict(title="Last-Mile Autonomous Delivery", description="NASSCOM DeepTech Club and e-commerce partner seeks robotics/CV startup for last-mile autonomous delivery in dense urban areas. 3-month paid pilot in Whitefield, Bangalore.", resource_type=ResourceType.partner, city="Bangalore", location_detail="Whitefield, Bangalore", tags=["Robotics", "Computer Vision", "Logistics", "Autonomous"], capacity_description="1 startup", org="NASSCOM DeepTech Club"),
            dict(title="Prof. Anuradha Murthy — Computational Biology & Drug Discovery", description="IISc professor and Strand Life Sciences co-founder. Expert in protein structure prediction, AI-driven drug discovery, and regulatory strategy for biotech startups.", resource_type=ResourceType.expert, city="Bangalore", location_detail="IISc / Virtual", tags=["Drug Discovery", "AI", "Biotech", "Regulatory"], capacity_description="4 hrs/month", org="IISc Society for Innovation and Development"),
            dict(title="Siddharth Hegde — EV & Mobility Systems Expert", description="Ex-Ola Electric, 10+ years in EV powertrains, battery management systems, and India-specific homologation. Advises on hardware product development and automotive partnerships.", resource_type=ResourceType.expert, city="Bangalore", location_detail="Bangalore / Virtual", tags=["EV", "Battery", "Automotive", "Hardware"], capacity_description="6 hrs/month", org="Bosch India Engineering Centre"),

            # ── DELHI ────────────────────────────────────────────────────────
            dict(title="IIT Delhi Semiconductor Device Lab", description="Advanced semiconductor characterization and device fabrication facility. Probe stations, parameter analyzers, PECVD, and mask aligner. Ideal for photovoltaics, power electronics, and sensor startups.", resource_type=ResourceType.infra, city="Delhi", location_detail="IIT Delhi, Hauz Khas", tags=["Semiconductor", "Photovoltaics", "Power Electronics", "Sensors"], capacity_description="10 slots/month", org="IIT Delhi Foundation for Innovation & Technology Transfer"),
            dict(title="AI & Cybersecurity Research Testbed", description="i-Hub's secure AI research infrastructure with GPU clusters, federated learning frameworks, and simulated critical infrastructure environments for cybersecurity testing.", resource_type=ResourceType.infra, city="Delhi", location_detail="IIT Delhi / Remote access", is_remote=True, tags=["AI", "Cybersecurity", "GPU", "Federated Learning"], capacity_description="Subscription", org="Delhi i-Hub Foundation (IIT Delhi)"),
            dict(title="Biofuel Blend Testing & Certification Pilot", description="BPCL seeks startups with novel biofuel formulations or blending technologies for testing in their refinery pipeline. Paid pilot with regulatory fast-track support.", resource_type=ResourceType.partner, city="Delhi", location_detail="BPCL R&D Centre, Noida", tags=["Biofuels", "Energy", "Refinery", "Sustainability"], capacity_description="2 startups", org="Bharat Petroleum Innovation Centre"),
            dict(title="Dual-Use Drone Technology Validation", description="DRDO invites deeptech startups with swarm intelligence, LIDAR, or lightweight composite structures to validate technology under controlled field conditions for both defence and civilian applications.", resource_type=ResourceType.partner, city="Delhi", location_detail="DRDO Facilities, Delhi NCR", tags=["Drones", "Defence", "LIDAR", "Composites"], capacity_description="1-2 startups", org="DRDO Technology Management"),
            dict(title="Air Quality Monitoring at Scale", description="Delhi government + TERI challenge: deploy low-cost, high-accuracy PM2.5/ozone sensor networks with edge AI for real-time air quality mapping across 200+ locations. ₹1.2 Cr in deployment grants.", resource_type=ResourceType.problem, city="Delhi", grant_amount="₹1.2 Cr", tags=["Air Quality", "IoT", "Edge AI", "Sensors", "Environment"], capacity_description="Open call", org="Delhi i-Hub Foundation (IIT Delhi)"),
            dict(title="Groundwater Contamination Detection", description="IIT Delhi and NMCG challenge: develop rapid detection kits or sensor systems for arsenic, fluoride, and nitrate contamination in rural groundwater. Target cost: <₹200 per test.", resource_type=ResourceType.problem, city="Delhi", grant_amount="₹60 Lakh", tags=["Water", "Sensors", "Rural", "Health"], capacity_description="3 teams", org="IIT Delhi Foundation for Innovation & Technology Transfer"),
            dict(title="Dr. Prashant Gupta — Power Electronics & Grid Tech", description="IIT Delhi professor specializing in power converters, microgrids, and EV charging infrastructure. Patent holder and experienced advisor for hardware deeptech startups raising Series A.", resource_type=ResourceType.expert, city="Delhi", location_detail="IIT Delhi / Virtual", tags=["Power Electronics", "EV Charging", "Microgrids", "Hardware"], capacity_description="4 hrs/month", org="IIT Delhi Foundation for Innovation & Technology Transfer"),
            dict(title="Neha Kapoor — Government Procurement & Policy Expert", description="Former NITI Aayog advisor. Deep expertise in navigating government procurement, GeM portal strategy, and DRDO/DST/BIRAC grant ecosystem for deeptech startups.", resource_type=ResourceType.expert, city="Delhi", location_detail="Delhi / Virtual", tags=["Policy", "Government", "Procurement", "Grants", "BIRAC"], capacity_description="5 hrs/month", org="DRDO Technology Management"),

            # ── PUNE ────────────────────────────────────────────────────────
            dict(title="Process Chemistry Scale-Up Facility", description="NCL's pilot plant for chemical process development: 5L to 500L reactors, continuous flow chemistry, and full analytical characterization. GMP-compatible documentation available.", resource_type=ResourceType.infra, city="Pune", location_detail="CSIR-NCL, Pashan Road, Pune", tags=["Chemistry", "Process", "Scale-up", "Pharma", "GMP"], capacity_description="8 slots/month", org="CSIR-NCL Innovation Centre"),
            dict(title="Automotive Materials Testing Lab", description="Tata Motors' materials testing centre: fatigue testing, crash simulation, NVH analysis, corrosion chambers, and lightweight composite evaluation. Industry-grade OEM-standard testing.", resource_type=ResourceType.infra, city="Pune", location_detail="Tata Motors R&D, Pimpri", tags=["Automotive", "Materials", "Testing", "Composites", "NVH"], capacity_description="6 slots/month", org="Pune iStart Incubator (Tata Motors)"),
            dict(title="EV Battery Pack Integration Pilot", description="Tata Motors is inviting battery management system or thermal management startups to integrate and test solutions in live EV development programs. Full technical access and paid pilot.", resource_type=ResourceType.partner, city="Pune", location_detail="Tata Motors EV Division, Pune", tags=["EV", "Battery", "BMS", "Thermal", "Automotive"], capacity_description="2 startups", org="Pune iStart Incubator (Tata Motors)"),
            dict(title="Edge AI for Manufacturing QC", description="Persistent Systems and Pune manufacturing partners seek edge AI startups for real-time visual quality inspection on production lines. 2-month paid deployment pilot.", resource_type=ResourceType.partner, city="Pune", location_detail="Pune Industrial Zone + Persistent Labs", tags=["Edge AI", "Manufacturing", "Computer Vision", "Industry 4.0"], capacity_description="2 startups", org="Persistent Systems Research Labs"),
            dict(title="Affordable Prosthetics & Orthotics", description="Tata Trusts and SPPU challenge: develop low-cost, high-function prosthetic limbs for India's rural population. Must cost <₹15,000 per unit and be repairable locally. ₹90 Lakh available.", resource_type=ResourceType.problem, city="Pune", grant_amount="₹90 Lakh", tags=["Medical Devices", "Assistive Tech", "Manufacturing", "Social Impact"], capacity_description="2 teams", org="Savitribai Phule Pune University Tech Transfer"),
            dict(title="Nitrogen Pollution Reduction in Agriculture", description="NCL and agricultural ministry challenge: novel inhibitors or sensor systems to reduce N₂O emissions and nitrogen runoff from Maharashtra farms. Pilot-ready solutions preferred.", resource_type=ResourceType.problem, city="Pune", grant_amount="₹70 Lakh", tags=["AgriTech", "Chemistry", "Environment", "Sensors"], capacity_description="3 teams", org="CSIR-NCL Innovation Centre"),
            dict(title="Dr. Kavita Joshi — Computational Chemistry & AI Drug Design", description="CSIR-NCL scientist and Persistent Systems research collaborator. Expert in molecular simulations, AI-driven materials discovery, and pharma tech transfer.", resource_type=ResourceType.expert, city="Pune", location_detail="NCL Pune / Virtual", tags=["Computational Chemistry", "AI", "Drug Design", "Materials"], capacity_description="5 hrs/month", org="CSIR-NCL Innovation Centre"),
            dict(title="Rajesh Bhosale — Automotive & EV Manufacturing Expert", description="25 years at Tata Motors and Mahindra. Deep expertise in automotive supply chain, manufacturing scale-up, and OEM partnership structuring for deeptech hardware startups.", resource_type=ResourceType.expert, city="Pune", location_detail="Pune / Virtual", tags=["Automotive", "Manufacturing", "Supply Chain", "OEM", "EV"], capacity_description="4 hrs/month", org="Pune iStart Incubator (Tata Motors)"),
        ]

        for rd in resources_data:
            if not db.query(Resource).filter(Resource.title == rd["title"]).first():
                org_name = rd.pop("org")
                org = created_orgs.get(org_name)
                if not org:
                    print(f"  ⚠ Org not found for: {rd['title']}")
                    continue
                r = Resource(**rd, organization_id=str(org.id))
                db.add(r)
        db.commit()
        print(f"✓ Resources seeded: {len(resources_data)} resources across 4 cities")

        # ── Sample entrepreneur users ─────────────────────────────────────
        entrepreneurs = [
            dict(email="ravi.kumar@photocatalyst.io", full_name="Ravi Kumar", city="Ahmedabad", startup_name="PhotoCatalyst.io", technology_focus=["Photocatalysis", "CO2 Reduction", "Materials"], trl_stage=4),
            dict(email="priya.nair@quantumedge.in", full_name="Priya Nair", city="Bangalore", startup_name="QuantumEdge", technology_focus=["Quantum Computing", "Algorithms"], trl_stage=3),
            dict(email="arjun.sharma@biokinetics.co", full_name="Arjun Sharma", city="Pune", startup_name="BioKinetics", technology_focus=["Synthetic Biology", "Fermentation"], trl_stage=5),
            dict(email="meera.pillai@airsen.io", full_name="Meera Pillai", city="Delhi", startup_name="AirSen.io", technology_focus=["IoT Sensors", "Air Quality", "Edge AI"], trl_stage=6),
            dict(email="vikram.bose@nexflow.in", full_name="Vikram Bose", city="Bangalore", startup_name="NexFlow", technology_focus=["Microfluidics", "Diagnostics"], trl_stage=4),
        ]
        for ed in entrepreneurs:
            if not db.query(User).filter(User.email == ed["email"]).first():
                initials, color = generate_avatar(ed["full_name"])
                u = User(
                    hashed_password=hash_password("Founder@1234"),
                    role=UserRole.entrepreneur,
                    avatar_initials=initials,
                    avatar_color=color,
                    is_verified=True,
                    **ed,
                )
                db.add(u)
        db.commit()
        print("✓ Sample entrepreneur users created")

        # ── Sample Meetings with Transcriptions & Summaries ─────────────────
        founder = db.query(User).filter(User.email == "ravi.kumar@photocatalyst.io").first()
        priya = db.query(User).filter(User.email == "priya.nair@quantumedge.in").first()
        ciie_admin = db.query(User).filter(User.email == "admin@ciie.co").first()

        if founder and not db.query(Meeting).filter(Meeting.created_by_id == str(founder.id)).first():
            sample_meetings = [
                dict(
                    title="Series A Pitch Prep with CIIE.CO",
                    description="Working through pitch deck narrative and funding ask with Vikram from CIIE.",
                    meeting_type=MeetingType.video_meeting,
                    source=MeetingSource.laptop,
                    duration_seconds=1825,
                    word_count=2340,
                    speaker_count=2,
                    language="en",
                    transcription_text="Ravi: Thanks for making time today, Vikram. I wanted to walk you through the revised deck and get your thoughts on our Series A narrative.\n\nVikram: Of course. I had a chance to review the draft. The technology moat section is compelling, but I think we need to tighten the commercial traction story.\n\nRavi: Right. We've had three paid pilots in the last quarter — Adani, Reliance, and Tata Chemicals. Total contract value is around 85 lakhs.\n\nVikram: That's great validation. Make that the opening hook. Investors want to see enterprise-grade validation before anything else. Also, your photocatalyst efficiency numbers — the 40% improvement over state-of-the-art — that should be in the first three slides.\n\nRavi: Got it. On the ask, we're raising 30 crores. Deploying 18 months of runway: 40% R&D scale-up, 30% commercial team build, 20% IP and regulatory, 10% working capital.\n\nVikram: The split is reasonable. But at your stage, investors will push you on unit economics. Do you have a clear picture of cost per gram of catalyst at scale?\n\nRavi: At 100kg/month production, we project around 280 rupees per gram. At 1 ton/month, we drop to 95 rupees. That beats the imported alternative by 60%.\n\nVikram: Perfect. Add that curve to the deck. Next steps — let's schedule a follow-up with two of our LP investors next week. I'll make intros to Prime Ventures and Omnivore by Friday.\n\nRavi: Amazing. One more thing — the IIT Madras licensing deal. Any advice on how to present that?\n\nVikram: Be upfront about royalty obligations but emphasize the exclusive global field of use. That's a major asset.\n\nRavi: Understood. I'll revise and send v4 of the deck by Tuesday.",
                    summary_text="Ravi and Vikram from CIIE.CO reviewed the Series A pitch deck for PhotoCatalyst.io's ₹30 Cr raise. Key feedback focused on leading with commercial traction (3 paid pilots totaling ₹85L with Adani, Reliance, Tata Chemicals) and the technology's 40% efficiency advantage. Unit economics discussion confirmed attractive scaling curve: ₹280/gram at 100kg/month dropping to ₹95/gram at 1 ton/month, beating imports by 60%.\n\nFunding allocation (40% R&D, 30% commercial, 20% IP/regulatory, 10% working capital) deemed reasonable for the stage. Vikram committed to making LP investor introductions at Prime Ventures and Omnivore by end of week. The IIT Madras licensing deal should be positioned as an exclusive global field of use asset.\n\nRavi will deliver pitch deck v4 by Tuesday with revisions incorporating Vikram's feedback.",
                    key_topics=["Series A fundraising", "Pitch deck", "Unit economics", "Commercial traction", "IIT licensing", "LP introductions"],
                    action_items=[
                        {"task": "Deliver pitch deck v4 with traction hook on slide 1", "assignee": "Ravi Kumar", "due_date": "Tuesday", "completed": False},
                        {"task": "Add unit economics curve (₹280 → ₹95/gram scaling)", "assignee": "Ravi Kumar", "due_date": "Tuesday", "completed": False},
                        {"task": "Make LP intros to Prime Ventures and Omnivore", "assignee": "Vikram Nair", "due_date": "Friday", "completed": True},
                        {"task": "Schedule follow-up with 2 LP investors", "assignee": "Vikram Nair", "due_date": "Next week", "completed": False},
                    ],
                    decisions=[
                        {"decision": "Lead pitch deck with commercial traction narrative", "context": "3 paid pilots + ₹85L contract value is stronger hook than technology story"},
                        {"decision": "Present IIT Madras licensing as exclusive global field of use asset", "context": "Turns royalty obligation into strategic advantage"},
                    ],
                    sentiment="positive",
                ),
                dict(
                    title="Client Call: Adani Pilot Program Kickoff",
                    description="Kickoff call with Adani Enterprises innovation team for the photocatalyst pilot at Mundra.",
                    meeting_type=MeetingType.phone_call,
                    source=MeetingSource.phone,
                    duration_seconds=2712,
                    word_count=3120,
                    speaker_count=3,
                    language="en",
                    transcription_text="Rahul (Adani): Welcome everyone to the Adani pilot program kickoff. I have Ravi from PhotoCatalyst, myself, and Priya from our Mundra operations team on the line. Let's talk about the 3-month pilot scope.\n\nRavi: Thanks Rahul. To set context, we'll be deploying our visible-light photocatalyst at the Mundra effluent treatment plant to target organic micropollutants. Target: 85% removal efficiency at 2000 liters per hour throughput.\n\nPriya (Adani Mundra): Great. The CETP handles about 18 million liters a day. We can allocate 2000 LPH of side-stream for the pilot. Installation window is the last week of this month.\n\nRavi: Perfect. We'll need about 3 days for system integration, 2 days for calibration, then we run continuous operation with weekly samples sent to NABL labs for independent verification.\n\nRahul: Ravi, on the commercial side — our pilot terms are clear but let's revisit. 15 lakh fixed fee, plus a success bonus of 10 lakh if we hit the 85% target consistently over the final month.\n\nRavi: Agreed. I'll send the revised contract with those terms by tomorrow.\n\nPriya: One concern — what's the catalyst replacement cycle? Our current system needs monthly media changes, which is expensive.\n\nRavi: Our catalyst is regenerable. We estimate 18-month lifetime with quarterly in-situ regeneration. That's a significant opex improvement.\n\nRahul: That number will interest our sustainability team. Can you share supporting data from your lab tests?\n\nRavi: Absolutely. I'll email the accelerated aging study report today.\n\nPriya: Also, let's discuss safety protocols. Our EHS team will need an MSDS for the catalyst and an HIRA analysis before go-live.\n\nRavi: Noted. I'll have my team send the MSDS and do a joint HIRA session with your EHS team before installation.\n\nRahul: Let's establish a weekly standing call, every Monday at 11 AM. Any questions before we wrap?\n\nRavi: No, looks good. Excited to get started.",
                    summary_text="Kickoff call for the 3-month PhotoCatalyst pilot at Adani's Mundra Combined Effluent Treatment Plant (CETP). Scope: deploy visible-light photocatalyst targeting 85% removal of organic micropollutants at 2000 LPH side-stream throughput, with weekly independent verification by NABL labs.\n\nCommercial terms confirmed: ₹15L fixed fee + ₹10L success bonus on meeting 85% target consistently in month 3. Installation window is end of month with 3-day integration and 2-day calibration timeline.\n\nKey technical discussion points: 18-month catalyst lifetime with quarterly in-situ regeneration represents significant opex improvement over existing monthly media changes. Adani sustainability team will be interested in accelerated aging data.\n\nRequired deliverables before go-live: revised contract, accelerated aging study report, catalyst MSDS, joint HIRA session with Adani EHS team. Weekly standing call established for Mondays at 11 AM.",
                    key_topics=["Adani pilot program", "CETP deployment", "Photocatalyst performance", "Commercial terms", "Safety compliance", "NABL verification"],
                    action_items=[
                        {"task": "Send revised contract with ₹15L fixed + ₹10L success bonus", "assignee": "Ravi Kumar", "due_date": "Tomorrow", "completed": True},
                        {"task": "Email accelerated aging study report to Rahul", "assignee": "Ravi Kumar", "due_date": "Today", "completed": True},
                        {"task": "Share catalyst MSDS with Adani EHS team", "assignee": "PhotoCatalyst team", "due_date": "This week", "completed": False},
                        {"task": "Schedule joint HIRA session with Adani EHS", "assignee": "Both teams", "due_date": "Before installation", "completed": False},
                        {"task": "Attend weekly Monday 11 AM standup", "assignee": "All", "due_date": "Ongoing", "completed": False},
                    ],
                    decisions=[
                        {"decision": "Pilot will target 85% organic micropollutant removal at 2000 LPH", "context": "Side-stream from 18 MLD CETP infrastructure"},
                        {"decision": "Commercial structure: ₹15L fixed + ₹10L performance bonus", "context": "Balances upfront cost coverage with outcome alignment"},
                        {"decision": "Weekly Monday 11 AM standup call", "context": "Consistent cadence for pilot monitoring"},
                    ],
                    sentiment="positive",
                ),
                dict(
                    title="Lab Standup: Photocatalyst Synthesis Optimization",
                    description="Weekly lab team sync on TiO2 doping experiments and characterization results.",
                    meeting_type=MeetingType.in_person,
                    source=MeetingSource.laptop,
                    duration_seconds=1420,
                    word_count=1890,
                    speaker_count=4,
                    language="en",
                    transcription_text="Ravi: Let's start with the doping experiments. Aisha, where are we on the copper-modified TiO2 batch?\n\nAisha: We completed three batches last week at varying Cu concentrations — 0.5%, 1.5%, and 3%. The 1.5% batch shows the highest activity in methylene blue degradation tests: 92% in 45 minutes under visible light.\n\nRavi: That beats our baseline by 18 percentage points. What does the XRD look like?\n\nAisha: Anatase phase dominant, with some rutile forming at the 3% loading. Crystallite size averages 18 nanometers at optimal doping.\n\nRavi: Good. Rohan, what about scale-up feasibility?\n\nRohan: I've modeled the sol-gel scale to 5 kg batch. The main risk is uniform copper dispersion at that scale. We may need to switch to the hydrothermal route, which is more forgiving but costs about 30% more in equipment capex.\n\nRavi: Let's prioritize performance for now. If hydrothermal gives us tighter distribution, the commercial case will still close. Can you spec out the reactor by next week?\n\nRohan: Yes. I'll have the equipment list and vendor quotes ready.\n\nMeera: On characterization side — I finished the BET surface area measurements. Our 1.5% Cu-TiO2 has 68 square meters per gram, which is competitive. Pore volume is 0.24 cc/gram.\n\nRavi: That's solid. What about the accelerated stability tests?\n\nMeera: 500 hours under continuous UV-vis irradiation. We see about 4% activity loss. Extrapolating, that suggests our 18-month lifetime claim is defensible.\n\nRavi: Excellent. Make sure we capture that in the next investor update.",
                    summary_text="Weekly lab team standup reviewing progress on copper-modified TiO2 photocatalyst synthesis and characterization. The 1.5% Cu loading batch demonstrated best-in-class performance: 92% methylene blue degradation in 45 minutes under visible light, beating baseline by 18 percentage points.\n\nCharacterization data supports commercial claims: anatase-dominant phase, 18 nm crystallite size, 68 m²/g BET surface area, 0.24 cc/g pore volume. Most importantly, 500-hour accelerated stability tests show only 4% activity loss, defending the 18-month catalyst lifetime claim used in commercial discussions.\n\nScale-up concerns raised around uniform copper dispersion at 5 kg batch via sol-gel route. Team agreed to evaluate hydrothermal synthesis alternative despite ~30% higher equipment capex, since tighter distribution improves commercial viability.",
                    key_topics=["Copper doping", "TiO2 synthesis", "Characterization", "Scale-up", "Stability testing", "Hydrothermal route"],
                    action_items=[
                        {"task": "Spec out hydrothermal reactor with vendor quotes", "assignee": "Rohan", "due_date": "Next week", "completed": False},
                        {"task": "Include 500hr stability data in next investor update", "assignee": "Ravi", "due_date": "This month", "completed": False},
                        {"task": "Run additional 1.5% Cu batches for reproducibility", "assignee": "Aisha", "due_date": "This week", "completed": False},
                    ],
                    decisions=[
                        {"decision": "Prioritize 1.5% Cu-TiO2 formulation for pilot scale-up", "context": "Best performance: 92% activity in 45 min"},
                        {"decision": "Evaluate hydrothermal synthesis despite 30% capex premium", "context": "Tighter copper dispersion justifies higher upfront cost"},
                    ],
                    sentiment="positive",
                ),
            ]

            for md in sample_meetings:
                meeting = Meeting(
                    **md,
                    status=MeetingStatus.completed,
                    meeting_date=datetime.utcnow() - timedelta(days=len(sample_meetings)),
                    created_by_id=str(founder.id),
                    organization_id=None,
                )
                db.add(meeting)
                db.flush()

                # Add founder as host
                db.add(MeetingParticipant(
                    meeting_id=str(meeting.id),
                    user_id=str(founder.id),
                    name=founder.full_name,
                    email=founder.email,
                    role=ParticipantRole.host,
                ))
                # Add CIIE admin as participant on the pitch meeting
                if "Series A" in md["title"] and ciie_admin:
                    db.add(MeetingParticipant(
                        meeting_id=str(meeting.id),
                        user_id=str(ciie_admin.id),
                        name=ciie_admin.full_name,
                        email=ciie_admin.email,
                        role=ParticipantRole.participant,
                    ))

            db.commit()
            print(f"✓ Sample meetings created: {len(sample_meetings)} with full transcriptions and summaries")

            # Share one meeting with Priya
            if priya:
                pitch_meeting = db.query(Meeting).filter(
                    Meeting.created_by_id == str(founder.id),
                    Meeting.title.like("%Series A%"),
                ).first()
                if pitch_meeting and not db.query(SharedSummary).filter(
                    SharedSummary.meeting_id == str(pitch_meeting.id),
                    SharedSummary.shared_with_id == str(priya.id),
                ).first():
                    db.add(SharedSummary(
                        meeting_id=str(pitch_meeting.id),
                        shared_by_id=str(founder.id),
                        shared_with_id=str(priya.id),
                        message="Priya — notes from my pitch prep with CIIE. Their feedback on commercial traction framing is golden. Worth applying to your QuantumEdge deck!",
                        include_transcription=False,
                        include_action_items=True,
                    ))
                    db.commit()
                    print("✓ Sample shared summary created")

        print("\n🎉 Seed complete!")
        print("\nTest credentials:")
        print("  Platform admin: admin@translationengine.in / Admin@1234")
        print("  Sample founder: ravi.kumar@photocatalyst.io / Founder@1234")
        print("  Org admin:      admin@ciie.co / OrgAdmin@1234")

    finally:
        db.close()

if __name__ == "__main__":
    seed()
