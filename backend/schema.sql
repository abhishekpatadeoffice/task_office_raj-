CREATE EXTENSION IF NOT EXISTS citext;

CREATE SEQUENCE IF NOT EXISTS user_details_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.user_details (
    id BIGINT PRIMARY KEY DEFAULT nextval('user_details_id_seq'::regclass),
    first_name CITEXT,
    last_name CITEXT,
    email CITEXT UNIQUE,
    phone_number CITEXT,
    whatsapp_number CITEXT,
    employment_type CITEXT,
    user_name CITEXT UNIQUE,
    title CITEXT,
    joining_date DATE,
    address TEXT,
    city CITEXT,
    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    status BOOLEAN DEFAULT TRUE,

    CONSTRAINT user_details_fk1
        FOREIGN KEY (created_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT user_details_fk2
        FOREIGN KEY (updated_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

-- user_relational

CREATE SEQUENCE IF NOT EXISTS user_relational_user_relational_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.user_relational (
    user_relational_id BIGINT PRIMARY KEY DEFAULT nextval('user_relational_user_relational_id'::regclass),

    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    department_id BIGINT NOT NULL,
    reporting_to BIGINT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT user_relational_fk1
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT user_relational_fk2
        FOREIGN KEY (role_id)
        REFERENCES public.mst_role(role_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT user_relational_fk3
        FOREIGN KEY (department_id)
        REFERENCES public.mst_department(department_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT user_relational_fk4
        FOREIGN KEY (reporting_to)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT user_relational_fk5
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT user_relational_fk6
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT user_relational_user_unique
        UNIQUE (user_id)
);

-- user_password
CREATE SEQUENCE IF NOT EXISTS user_password_user_password_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.user_password (
    user_password_id BIGINT PRIMARY KEY DEFAULT nextval('user_password_user_password_id_seq'::regclass),
    user_id BIGINT NOT NULL,
    password CITEXT NOT NULL,
    salt CITEXT,
    algorithm CITEXT DEFAULT 'bcrypt',
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_user_password_user
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON DELETE CASCADE
);

-- users_sessions
CREATE SEQUENCE IF NOT EXISTS users_sessions_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.users_sessions (
    id BIGINT PRIMARY KEY DEFAULT nextval('users_sessions_id_seq'::regclass),
    user_id BIGINT NOT NULL,
    refresh_token CITEXT NOT NULL,
    user_agent TEXT,
    platform CITEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_users_sessions_user
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON DELETE CASCADE
);

-- Existing deployments: run once against the live database.
-- ALTER TABLE public.users_sessions ADD COLUMN IF NOT EXISTS platform CITEXT;

-- trn_user_password_otp
CREATE SEQUENCE IF NOT EXISTS trn_user_password_otp_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_user_password_otp (
    password_otp_id BIGINT PRIMARY KEY DEFAULT nextval('trn_user_password_otp_id_seq'::regclass),
    user_id BIGINT NOT NULL,
    email CITEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    purpose CITEXT DEFAULT 'Forgot Password',
    expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    verified_at TIMESTAMP WITHOUT TIME ZONE,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMP WITHOUT TIME ZONE,
    attempt_count INTEGER DEFAULT 0,
    status BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT trn_user_password_otp_fk1
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trn_user_password_otp_user
    ON public.trn_user_password_otp(user_id, status, is_used, expires_at);

-- trn_user_activity_log (one row per API hit, for usage tracking)
CREATE SEQUENCE IF NOT EXISTS trn_user_activity_log_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_user_activity_log (
    activity_log_id BIGINT PRIMARY KEY DEFAULT nextval('trn_user_activity_log_id_seq'::regclass),
    user_id BIGINT,
    method CITEXT NOT NULL,
    endpoint TEXT NOT NULL,
    status_code INTEGER,
    ip_address CITEXT,
    user_agent TEXT,
    platform CITEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_user_activity_log_fk1
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

-- Existing deployments: run once against the live database.
-- ALTER TABLE public.trn_user_activity_log ADD COLUMN IF NOT EXISTS platform CITEXT;

CREATE INDEX IF NOT EXISTS idx_trn_user_activity_log_user_date
    ON public.trn_user_activity_log(user_id, created_at);

-- mst role

CREATE SEQUENCE IF NOT EXISTS mst_role_role_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_role (
    role_id BIGINT PRIMARY KEY DEFAULT nextval('mst_role_role_id'::regclass),

    role_name CITEXT NOT NULL,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_role_fk1
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_role_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_role_role_name_key
        UNIQUE (role_name)
);

-- mst department

CREATE SEQUENCE IF NOT EXISTS mst_department_department_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_department (
    department_id BIGINT PRIMARY KEY DEFAULT nextval('mst_department_department_id'::regclass),

    department_name CITEXT NOT NULL,
    department_head_id BIGINT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_department_fk1
        FOREIGN KEY (department_head_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_department_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_department_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_department_department_name_key
        UNIQUE (department_name)
);

-- mst_skillset

CREATE SEQUENCE IF NOT EXISTS mst_skillset_skillset_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_skillset (
    skillset_id BIGINT PRIMARY KEY DEFAULT nextval('mst_skillset_skillset_id'::regclass),

    skillset_name CITEXT NOT NULL,
    description TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_skillset_fk1
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_skillset_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_skillset_skillset_name_key
        UNIQUE (skillset_name)
);

--map_skillset_equipment

CREATE SEQUENCE IF NOT EXISTS map_skillset_equipment_skillset_equipment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.map_skillset_equipment (
    skillset_equipment_id BIGINT PRIMARY KEY
        DEFAULT nextval('map_skillset_equipment_skillset_equipment_id'::regclass),

    skillset_id BIGINT NOT NULL,
    equipment_id BIGINT NOT NULL,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT map_skillset_equipment_fk1
        FOREIGN KEY (skillset_id)
        REFERENCES public.mst_skillset(skillset_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_skillset_equipment_fk2
        FOREIGN KEY (equipment_id)
        REFERENCES public.mst_equipment(equipment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_skillset_equipment_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_skillset_equipment_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_skillset_equipment_uk1
        UNIQUE (skillset_id, equipment_id)
);

-- map_skillset_user

CREATE SEQUENCE IF NOT EXISTS map_skillset_user_skillset_user_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.map_skillset_user (
    skillset_user_id BIGINT PRIMARY KEY
        DEFAULT nextval('map_skillset_user_skillset_user_id'::regclass),

    user_id BIGINT NOT NULL,
    skillset_id BIGINT NOT NULL,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT map_skillset_user_fk1
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_skillset_user_fk2
        FOREIGN KEY (skillset_id)
        REFERENCES public.mst_skillset(skillset_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_skillset_user_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_skillset_user_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_skillset_user_uk1
        UNIQUE (user_id, skillset_id)
);

-- mst_customer

CREATE SEQUENCE IF NOT EXISTS mst_customer_customer_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_customer (
    customer_id BIGINT PRIMARY KEY
        DEFAULT nextval('mst_customer_customer_id'::regclass),

    title CITEXT,
    customer_name CITEXT NOT NULL,
    company_name CITEXT,

    phone_number BIGINT NOT NULL,
    email CITEXT,

    designation CITEXT,

    dob DATE,
    age INTEGER,
    anniversary DATE,

    ea_contact_name CITEXT,
    ea_contact_phone BIGINT,
    addresses JSONB DEFAULT '[]'::jsonb,
    family_details JSONB DEFAULT '[]'::jsonb,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_customer_fk1
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_customer_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_mst_customer_phone
    ON public.mst_customer (phone_number);

CREATE INDEX IF NOT EXISTS idx_mst_customer_email
    ON public.mst_customer (email);

ALTER TABLE public.mst_customer
ADD COLUMN IF NOT EXISTS company_name CITEXT;


-- hdr_enquiry


CREATE SEQUENCE IF NOT EXISTS hdr_enquiry_enquiry_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.hdr_enquiry (
    enquiry_id BIGINT PRIMARY KEY
        DEFAULT nextval('hdr_enquiry_enquiry_id'::regclass),

    enquiry_code CITEXT UNIQUE,

    category CITEXT,
    occasion CITEXT,
    event_type CITEXT,
    source CITEXT,
    source_details TEXT,
    source_email CITEXT,
    source_mobileno CITEXT,
    budget_range CITEXT,
    priority CITEXT,

    assigned_to BIGINT,
    last_activity TIMESTAMP WITHOUT TIME ZONE,

    deliverables JSONB DEFAULT '[]'::jsonb,

    enquiry_status CITEXT DEFAULT 'New',

    entity CITEXT,
    reference_name CITEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT hdr_enquiry_status_chk
CHECK (
    enquiry_status IN (
        'New',
        'Contacted',
        'In Discussion',
        'Quotation Sent',
        'Negotiation',
        'Confirmed',
        'Completed',
        'Closed',
        'Rejected'
    )
),


    CONSTRAINT hdr_enquiry_fk1
        FOREIGN KEY (assigned_to)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_enquiry_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_enquiry_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE INDEX IF NOT EXISTS idx_hdr_enquiry_assigned_to
    ON public.hdr_enquiry(assigned_to);




CREATE SEQUENCE IF NOT EXISTS det_enquiry_customer_enquiry_customer_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_enquiry_customer (
    enquiry_customer_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_enquiry_customer_enquiry_customer_id'::regclass),

    enquiry_id BIGINT NOT NULL,

    customer_name CITEXT NOT NULL,
    phone_number CITEXT,
    whatsapp_number CITEXT,
    email CITEXT,
    address TEXT,
    preferred_contact_mode CITEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_enquiry_customer_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_enquiry_customer_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_enquiry_customer_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_enquiry_customer_uk1
        UNIQUE (enquiry_id)
);



CREATE SEQUENCE IF NOT EXISTS det_enquiry_event_date_enquiry_event_date_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_enquiry_event_date (
    enquiry_event_date_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_enquiry_event_date_enquiry_event_date_id'::regclass),

    enquiry_id BIGINT NOT NULL,

    tentative_date DATE,
    shift CITEXT,
    venue CITEXT,
    city CITEXT,
    start_time TIME WITHOUT TIME ZONE,
    end_time TIME WITHOUT TIME ZONE,
    dress_code CITEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_enquiry_event_date_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);


CREATE SEQUENCE IF NOT EXISTS det_enquiry_followup_enquiry_followup_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_enquiry_followup (
    enquiry_followup_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_enquiry_followup_enquiry_followup_id'::regclass),

    enquiry_id BIGINT NOT NULL,

    followup_datetime TIMESTAMP WITHOUT TIME ZONE,
    notes TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_enquiry_followup_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_enquiry_followup_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_enquiry_followup_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE SEQUENCE IF NOT EXISTS det_enquiry_negotiation_enquiry_negotiation_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_enquiry_negotiation (
    enquiry_negotiation_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_enquiry_negotiation_enquiry_negotiation_id'::regclass),

    enquiry_id BIGINT NOT NULL,

    quoted_amount NUMERIC(12,2),
    discount_amount NUMERIC(12,2),
    reason TEXT,
    notes TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_enquiry_negotiation_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_enquiry_negotiation_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_enquiry_negotiation_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

CREATE SEQUENCE IF NOT EXISTS det_enquiry_note_enquiry_note_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_enquiry_note (
    enquiry_note_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_enquiry_note_enquiry_note_id'::regclass),

    enquiry_id BIGINT NOT NULL,

    note_type CITEXT,
    note TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_enquiry_note_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_enquiry_note_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_enquiry_note_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);



CREATE SEQUENCE IF NOT EXISTS hdr_event_event_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.hdr_event (
    event_id BIGINT PRIMARY KEY
        DEFAULT nextval('hdr_event_event_id'::regclass),

    customer_id BIGINT NOT NULL,
    enquiry_id BIGINT,

    event_name CITEXT NOT NULL,

    category CITEXT NOT NULL,
    event_type CITEXT NOT NULL,
    occasion CITEXT,
    source CITEXT,
    source_details TEXT,
    source_email CITEXT,
    source_mobileno CITEXT,

    event_budget CITEXT,

    status BOOLEAN DEFAULT TRUE,

    event_status CITEXT DEFAULT 'In Progress',

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT hdr_event_fk1
        FOREIGN KEY (customer_id)
        REFERENCES public.mst_customer(customer_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT hdr_event_fk2
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_event_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_event_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_event_source_chk
        CHECK (
            source IN (
                'Instagram',
                'Website',
                'Reference'
            )
        ),

    CONSTRAINT hdr_event_status_chk
        CHECK (
            event_status IN (
                'In Progress',
                'Confirmed',
                'Completed',
                'Closed',
                'Cancelled'
            )
        )
);

CREATE INDEX IF NOT EXISTS idx_hdr_event_customer_id
    ON public.hdr_event(customer_id);

CREATE INDEX IF NOT EXISTS idx_hdr_event_enquiry_id
    ON public.hdr_event(enquiry_id);

CREATE INDEX IF NOT EXISTS idx_hdr_event_event_status
    ON public.hdr_event(event_status);

-- Existing deployments: category/event_type are no longer DB-constrained — this taxonomy
-- changes too often for a CHECK constraint; validation now lives in event.validation.js only.
-- ALTER TABLE public.hdr_event DROP CONSTRAINT IF EXISTS hdr_event_category_chk;
-- ALTER TABLE public.hdr_event DROP CONSTRAINT IF EXISTS hdr_event_event_type_chk;



CREATE SEQUENCE IF NOT EXISTS det_payment_milestone_payment_milestone_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_payment_milestone (
    payment_milestone_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_payment_milestone_payment_milestone_id'::regclass),

    enquiry_id BIGINT,
    event_id BIGINT,

    percentage NUMERIC(5,2),
    description CITEXT,
    tentative_date DATE,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_payment_milestone_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_payment_milestone_fk2
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_payment_milestone_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_payment_milestone_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_payment_milestone_parent_chk
        CHECK (
            (enquiry_id IS NOT NULL AND event_id IS NULL)
            OR
            (enquiry_id IS NULL AND event_id IS NOT NULL)
        ),

    CONSTRAINT det_payment_milestone_percentage_chk
        CHECK (percentage >= 0 AND percentage <= 100)
);



CREATE SEQUENCE IF NOT EXISTS det_event_schedule_event_schedule_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_schedule (
    event_schedule_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_schedule_event_schedule_id'::regclass),

    event_id BIGINT NOT NULL,
    venue CITEXT,
    city CITEXT,
    tentative_date DATE,
    shift CITEXT,
    start_time TIME WITHOUT TIME ZONE,
    end_time TIME WITHOUT TIME ZONE,
    dress_code CITEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_event_schedule_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_schedule_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_schedule_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE SEQUENCE IF NOT EXISTS det_event_attachment_file_event_attachment_file_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_attachment_file (
    event_attachment_file_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_attachment_file_event_attachment_file_id'::regclass),

    event_id BIGINT NOT NULL,

    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    attachment_type TEXT,

    uploaded_by BIGINT,
    uploaded_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    status BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT det_event_attachment_file_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_attachment_file_fk2
        FOREIGN KEY (uploaded_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);



CREATE SEQUENCE IF NOT EXISTS map_event_skillset_event_skillset_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.map_event_skillset (
    event_skillset_id BIGINT PRIMARY KEY
        DEFAULT nextval('map_event_skillset_event_skillset_id'::regclass),

    event_id BIGINT NOT NULL,
    event_schedule_id BIGINT,
    skillset_id BIGINT NOT NULL,

    required_count INTEGER NOT NULL DEFAULT 0,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT map_event_skillset_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_event_skillset_fk2
        FOREIGN KEY (event_schedule_id)
        REFERENCES public.det_event_schedule(event_schedule_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_event_skillset_fk3
        FOREIGN KEY (skillset_id)
        REFERENCES public.mst_skillset(skillset_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT map_event_skillset_fk4
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_event_skillset_fk5
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT map_event_skillset_required_count_chk
        CHECK (required_count >= 0),

    CONSTRAINT map_event_skillset_uk1
        UNIQUE (event_id, event_schedule_id, skillset_id)
);



CREATE SEQUENCE IF NOT EXISTS mst_event_stage_event_stage_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_event_stage (
    event_stage_id BIGINT PRIMARY KEY
        DEFAULT nextval('mst_event_stage_event_stage_id'::regclass),

    stage_name CITEXT NOT NULL UNIQUE,
    sequence_no INTEGER NOT NULL,

    status BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);


CREATE SEQUENCE IF NOT EXISTS det_event_stage_tracking_event_stage_tracking_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_stage_tracking (
    event_stage_tracking_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_stage_tracking_event_stage_tracking_id'::regclass),

    event_id BIGINT NOT NULL,
    event_stage_id BIGINT NOT NULL,

    stage_status CITEXT DEFAULT 'pending',

    started_at TIMESTAMP WITHOUT TIME ZONE,
    completed_at TIMESTAMP WITHOUT TIME ZONE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_event_stage_tracking_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_stage_tracking_fk2
        FOREIGN KEY (event_stage_id)
        REFERENCES public.mst_event_stage(event_stage_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT det_event_stage_tracking_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_stage_tracking_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_stage_tracking_status_chk
        CHECK (
            stage_status IN (
                'pending',
                'in_progress',
                'completed',
                'skipped'
            )
        ),

    CONSTRAINT det_event_stage_tracking_uk1
        UNIQUE (event_id, event_stage_id)
);


CREATE SEQUENCE IF NOT EXISTS det_event_deliverable_event_deliverable_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_deliverable (
    event_deliverable_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_deliverable_event_deliverable_id'::regclass),

    event_id BIGINT NOT NULL,

    deliverable_name CITEXT NOT NULL,
    duration INTEGER,
    duration_unit CITEXT,
    deliverable_type CITEXT,
    remark TEXT,

    deliverable_category CITEXT,

    deliverable_status CITEXT DEFAULT 'Pending',

    completed_at TIMESTAMP WITHOUT TIME ZONE,
    completed_by BIGINT,

    sent_to_client_date TIMESTAMP WITHOUT TIME ZONE,
    client_approval_date TIMESTAMP WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_event_deliverable_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_deliverable_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_deliverable_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_deliverable_fk4
        FOREIGN KEY (completed_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_deliverable_duration_unit_chk
        CHECK (
            duration_unit IN (
                'Hours',
                'Days'
            )
        ),

    CONSTRAINT det_event_deliverable_type_chk
        CHECK (
            deliverable_type IN (
                'Onsite',
                'Project'
            )
        ),

    CONSTRAINT det_event_deliverable_status_chk
        CHECK (
            deliverable_status IN (
                'Pending',
                'In Progress',
                'Completed',
                'Delivered',
                'Approved'
            )
        ),

    CONSTRAINT det_event_deliverable_duration_chk
        CHECK (duration >= 0)
);

-- Existing deployments: deliverable_category is no longer DB-constrained — this taxonomy
-- changes too often for a CHECK constraint; validation now lives in event.validation.js only.
-- ALTER TABLE public.det_event_deliverable DROP CONSTRAINT IF EXISTS det_event_deliverable_category_chk;



CREATE SEQUENCE IF NOT EXISTS hdr_checklist_checklist_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.hdr_checklist (
    checklist_id BIGINT PRIMARY KEY
        DEFAULT nextval('hdr_checklist_checklist_id'::regclass),

    event_id BIGINT NOT NULL,

    checklist_name CITEXT NOT NULL,
    description TEXT,

    is_predefined BOOLEAN DEFAULT FALSE,

    checklist_status CITEXT DEFAULT 'Pending',

    completed_at TIMESTAMP WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT hdr_checklist_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT hdr_checklist_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_checklist_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_checklist_status_chk
        CHECK (
            checklist_status IN (
                'Pending',
                'In Progress',
                'Completed'
            )
        )
);


CREATE SEQUENCE IF NOT EXISTS det_checklist_item_checklist_item_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_checklist_item (
    checklist_item_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_checklist_item_checklist_item_id'::regclass),

    checklist_id BIGINT NOT NULL,

    item_name CITEXT NOT NULL,
    description TEXT,

    item_status CITEXT DEFAULT 'Pending',

    completed_at TIMESTAMP WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_checklist_item_fk1
        FOREIGN KEY (checklist_id)
        REFERENCES public.hdr_checklist(checklist_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_checklist_item_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_checklist_item_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_checklist_item_status_chk
        CHECK (
            item_status IN (
                'Pending',
                'In Progress',
                'Completed'
            )
        )
);


CREATE SEQUENCE IF NOT EXISTS det_checklist_attachment_checklist_attachment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_checklist_attachment (
    checklist_attachment_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_checklist_attachment_checklist_attachment_id'::regclass),

    checklist_id BIGINT,
    checklist_item_id BIGINT,

    file_name TEXT,
    file_url TEXT NOT NULL,

    uploaded_by BIGINT,
    uploaded_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    status BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT det_checklist_attachment_fk1
        FOREIGN KEY (checklist_id)
        REFERENCES public.hdr_checklist(checklist_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_checklist_attachment_fk2
        FOREIGN KEY (checklist_item_id)
        REFERENCES public.det_checklist_item(checklist_item_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_checklist_attachment_fk3
        FOREIGN KEY (uploaded_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_checklist_attachment_parent_chk
        CHECK (
            (checklist_id IS NOT NULL AND checklist_item_id IS NULL)
            OR
            (checklist_id IS NULL AND checklist_item_id IS NOT NULL)
        )
);


CREATE SEQUENCE IF NOT EXISTS hdr_event_team_event_team_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.hdr_event_team (
    event_team_id BIGINT PRIMARY KEY
        DEFAULT nextval('hdr_event_team_event_team_id'::regclass),

    team_name CITEXT NOT NULL,
    event_schedule_id BIGINT NOT NULL,

    departure_time TIME WITHOUT TIME ZONE,
    event_time TIME WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT hdr_event_team_fk1
        FOREIGN KEY (event_schedule_id)
        REFERENCES public.det_event_schedule(event_schedule_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT hdr_event_team_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_event_team_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE SEQUENCE IF NOT EXISTS det_event_team_assignment_event_team_assignment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_team_assignment (
    event_team_assignment_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_team_assignment_event_team_assignment_id'::regclass),

    event_team_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,

    assignment_status CITEXT DEFAULT 'pending',
    rejection_reason TEXT,

    is_group_photo BOOLEAN DEFAULT FALSE,

    assigned_by BIGINT,
    assigned_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    responded_at TIMESTAMP WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    CONSTRAINT det_event_team_assignment_fk1
        FOREIGN KEY (event_team_id)
        REFERENCES public.hdr_event_team(event_team_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_team_assignment_fk2
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_team_assignment_fk3
        FOREIGN KEY (assigned_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_team_assignment_status_chk
        CHECK (
            assignment_status IN (
                'pending',
                'accepted',
                'rejected'
            )
        ),

    CONSTRAINT det_event_team_assignment_uk1
        UNIQUE (event_team_id, user_id)
);


CREATE SEQUENCE IF NOT EXISTS det_event_equipment_assignment_event_equipment_assignment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_equipment_assignment (
    event_equipment_assignment_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_equipment_assignment_event_equipment_assignment_id'::regclass),

    event_team_assignment_id BIGINT NOT NULL,
    equipment_id BIGINT NOT NULL,

    qty BIGINT NOT NULL,

    assignment_status CITEXT DEFAULT 'Assigned',

    assigned_by BIGINT,
    assigned_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    returned_at TIMESTAMP WITHOUT TIME ZONE,

    status BOOLEAN DEFAULT TRUE,

    CONSTRAINT det_event_equipment_assignment_fk1
        FOREIGN KEY (event_team_assignment_id)
        REFERENCES public.det_event_team_assignment(event_team_assignment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_equipment_assignment_fk2
        FOREIGN KEY (equipment_id)
        REFERENCES public.mst_equipment(equipment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_equipment_assignment_fk3
        FOREIGN KEY (assigned_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_equipment_assignment_status_chk
        CHECK (
            assignment_status IN (
                'Assigned',
                'Returned',
                'Lost',
                'Damaged'
            )
        ),

    CONSTRAINT det_event_equipment_assignment_qty_chk
        CHECK (qty > 0),

    CONSTRAINT det_event_equipment_assignment_uk1
        UNIQUE (event_team_assignment_id, equipment_id)
);

CREATE SEQUENCE IF NOT EXISTS det_event_equipment_tracking_event_equipment_tracking_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_equipment_tracking (
    event_equipment_tracking_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_equipment_tracking_event_equipment_tracking_id'::regclass),

    event_equipment_assignment_id BIGINT NOT NULL,

    punch_type CITEXT NOT NULL,

    latitude NUMERIC,
    longitude NUMERIC,
    geo_location TEXT,

    punched_by BIGINT,
    punched_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    status BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT det_event_equipment_tracking_fk1
        FOREIGN KEY (event_equipment_assignment_id)
        REFERENCES public.det_event_equipment_assignment(event_equipment_assignment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_equipment_tracking_fk2
        FOREIGN KEY (punched_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_equipment_tracking_punch_chk
        CHECK (
            punch_type IN (
                'Office Check Out',
                'Site Check In',
                'Site Check Out',
                'Office Check In'
            )
        )
);

ALTER TABLE det_event_equipment_tracking
DROP CONSTRAINT IF EXISTS det_event_equipment_tracking_punch_chk;

UPDATE det_event_equipment_tracking
SET punch_type = CASE
    WHEN punch_type = 'Check Out' THEN 'Office Check Out'
    WHEN punch_type = 'Check In' THEN 'Office Check In'
    ELSE punch_type
END;

ALTER TABLE det_event_equipment_tracking
ADD CONSTRAINT det_event_equipment_tracking_punch_chk
CHECK (
    punch_type IN (
        'Office Check Out',
        'Site Check In',
        'Site Check Out',
        'Office Check In'
    )
);


CREATE SEQUENCE IF NOT EXISTS mst_equipment_equipment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_equipment (
    equipment_id BIGINT PRIMARY KEY
        DEFAULT nextval('mst_equipment_equipment_id'::regclass),

    equipment_name CITEXT NOT NULL,

    category CITEXT,
    brand CITEXT,
    model CITEXT,

    serial_no CITEXT UNIQUE,

    ownership_type CITEXT NOT NULL,

    vendor_name CITEXT,
    vendor_email CITEXT,
    vendor_mobileno CITEXT,

    price_per_day NUMERIC(10,2) DEFAULT 0,
    total_quantity BIGINT DEFAULT 1,

    description TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_equipment_fk1
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_equipment_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_equipment_ownership_chk
        CHECK (
            ownership_type IN (
                'Owned',
                'Rental'
            )
        ),

    CONSTRAINT mst_equipment_qty_chk
        CHECK (total_quantity >= 0)
);

CREATE SEQUENCE IF NOT EXISTS trn_equipment_stock_equipment_stock_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_equipment_stock (
    equipment_stock_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_equipment_stock_equipment_stock_id'::regclass),

    equipment_id BIGINT NOT NULL,

    total_qty BIGINT NOT NULL,
    available_qty BIGINT NOT NULL,
    in_use_qty BIGINT DEFAULT 0,
    maintenance_qty BIGINT DEFAULT 0,

    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_equipment_stock_fk1
        FOREIGN KEY (equipment_id)
        REFERENCES public.mst_equipment(equipment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_equipment_stock_uk1
        UNIQUE (equipment_id),

    CONSTRAINT trn_equipment_stock_qty_chk
        CHECK (
            total_qty >= 0
            AND available_qty >= 0
            AND in_use_qty >= 0
            AND maintenance_qty >= 0
        )
);


CREATE SEQUENCE IF NOT EXISTS trn_equipment_log_equipment_log_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_equipment_log (
    equipment_log_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_equipment_log_equipment_log_id'::regclass),

    equipment_id BIGINT NOT NULL,
    event_id BIGINT,

    action_type CITEXT,

    qty BIGINT,

    remarks TEXT,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_equipment_log_fk1
        FOREIGN KEY (equipment_id)
        REFERENCES public.mst_equipment(equipment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_equipment_log_fk2
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_equipment_log_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_equipment_log_action_chk
        CHECK (
            action_type IN (
                'Added',
                'Assigned',
                'Returned',
                'Maintenance',
                'Damaged',
                'Lost'
            )
        ),

    CONSTRAINT trn_equipment_log_qty_chk
        CHECK (qty > 0)
);


CREATE SEQUENCE IF NOT EXISTS trn_event_attendance_event_attendance_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_event_attendance (
    event_attendance_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_event_attendance_event_attendance_id'::regclass),

    event_team_assignment_id BIGINT NOT NULL,
    
    attendance_type CITEXT NOT NULL,

    geo_location TEXT,
    city CITEXT,
    latitude NUMERIC,
    longitude NUMERIC,

    file_url TEXT,
    file_name TEXT,

    attendance_date DATE DEFAULT CURRENT_DATE,
    attendance_time TIME WITHOUT TIME ZONE DEFAULT CURRENT_TIME,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_event_attendance_fk1
        FOREIGN KEY (event_team_assignment_id)
        REFERENCES public.det_event_team_assignment(event_team_assignment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_event_attendance_type_chk
        CHECK (
            attendance_type IN (
                'check-in',
                'check-out'
            )
        )
);


CREATE SEQUENCE IF NOT EXISTS det_event_media_event_media_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_media (
    event_media_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_media_event_media_id'::regclass),

    event_team_id BIGINT NOT NULL,

    file_name TEXT,
    file_url TEXT NOT NULL,

    latitude NUMERIC,
    longitude NUMERIC,
    geo_location TEXT,

    captured_at TIMESTAMP WITHOUT TIME ZONE,

    uploaded_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    status BOOLEAN DEFAULT TRUE,

    CONSTRAINT det_event_media_fk1
        FOREIGN KEY (event_team_id)
        REFERENCES public.hdr_event_team(event_team_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_media_fk2
        FOREIGN KEY (uploaded_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE SEQUENCE IF NOT EXISTS mst_feedback_question_feedback_question_id
START WITH 1000;

CREATE TABLE IF NOT EXISTS public.mst_feedback_question (
    feedback_question_id BIGINT PRIMARY KEY
        DEFAULT nextval(
            'mst_feedback_question_feedback_question_id'::regclass
        ),

    question_title CITEXT NOT NULL,

    question_type VARCHAR(20) NOT NULL,

    options JSONB,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT mst_feedback_question_type_chk
        CHECK (
            question_type IN ('single_choice', 'text')
        ),

    CONSTRAINT mst_feedback_question_options_chk
        CHECK (
            (
                question_type = 'single_choice'
                AND options IS NOT NULL
                AND jsonb_typeof(options) = 'array'
                AND jsonb_array_length(options) > 0
            )
            OR
            (
                question_type = 'text'
                AND options IS NULL
            )
        ),

    CONSTRAINT mst_feedback_question_fk1
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT mst_feedback_question_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


CREATE SEQUENCE IF NOT EXISTS trn_feedback_response_feedback_response_id
START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_feedback_response (
    feedback_response_id BIGINT PRIMARY KEY
        DEFAULT nextval(
            'trn_feedback_response_feedback_response_id'::regclass
        ),

    event_schedule_id BIGINT NOT NULL,

    user_id BIGINT NOT NULL,

    feedback_question_id BIGINT NOT NULL,

    selected_option CITEXT,

    answer_text TEXT,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_feedback_response_answer_chk
        CHECK (
            (
                selected_option IS NOT NULL
                AND answer_text IS NULL
            )
            OR
            (
                selected_option IS NULL
                AND NULLIF(TRIM(answer_text), '') IS NOT NULL
            )
        ),

    CONSTRAINT trn_feedback_response_unique
        UNIQUE (
            event_schedule_id,
            user_id,
            feedback_question_id
        ),

    CONSTRAINT trn_feedback_response_fk1
        FOREIGN KEY (event_schedule_id)
        REFERENCES public.det_event_schedule(event_schedule_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_feedback_response_fk2
        FOREIGN KEY (user_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_feedback_response_fk3
        FOREIGN KEY (feedback_question_id)
        REFERENCES public.mst_feedback_question(feedback_question_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

CREATE SEQUENCE IF NOT EXISTS trn_data_transfer_data_transfer_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_data_transfer (
    data_transfer_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_data_transfer_data_transfer_id'::regclass),

    event_equipment_assignment_id BIGINT NOT NULL,

    received_by BIGINT,

    data_type CITEXT,
    data_size_gb NUMERIC(10,2),

    transfer_status CITEXT DEFAULT 'In Progress',

    remarks TEXT,
    completed_at TIMESTAMP WITHOUT TIME ZONE,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT trn_data_transfer_fk1
        FOREIGN KEY (event_equipment_assignment_id)
        REFERENCES public.det_event_equipment_assignment(event_equipment_assignment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_data_transfer_fk2
        FOREIGN KEY (received_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_data_transfer_status_chk
        CHECK (
            transfer_status IN (
        'Pending',
        'In Progress',
        'Completed',
        'Rejected'
            )
        ),

    CONSTRAINT trn_data_transfer_size_chk
        CHECK (data_size_gb >= 0),

CONSTRAINT trn_data_transfer_uk
UNIQUE (event_equipment_assignment_id)
);



CREATE SEQUENCE IF NOT EXISTS hdr_event_editing_assignment_event_editing_assignment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.hdr_event_editing_assignment (
    event_editing_assignment_id BIGINT PRIMARY KEY
        DEFAULT nextval('hdr_event_editing_assignment_event_editing_assignment_id'::regclass),

    event_id BIGINT NOT NULL,

    team_lead_id BIGINT NOT NULL,

    total_photos BIGINT DEFAULT 0,
    total_videos BIGINT DEFAULT 0,

    assignment_status CITEXT DEFAULT 'Pending',

    start_date DATE,
    start_time TIME WITHOUT TIME ZONE,
    end_date DATE,
    end_time TIME WITHOUT TIME ZONE,

    assigned_by BIGINT,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT hdr_event_editing_assignment_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT hdr_event_editing_assignment_fk2
        FOREIGN KEY (team_lead_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT hdr_event_editing_assignment_fk3
        FOREIGN KEY (assigned_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT hdr_event_editing_assignment_status_chk
        CHECK (
            assignment_status IN (
                'Pending',
                'Assigned',
                'In Progress',
                'Completed',
                'Cancelled'
            )
        ),

    CONSTRAINT hdr_event_editing_assignment_qty_chk
        CHECK (
            total_photos >= 0
            AND total_videos >= 0
        )
);

-- Existing deployments: run once against the live database.
-- ALTER TABLE public.hdr_event_editing_assignment ADD COLUMN IF NOT EXISTS start_time TIME WITHOUT TIME ZONE;
-- ALTER TABLE public.hdr_event_editing_assignment ADD COLUMN IF NOT EXISTS end_time TIME WITHOUT TIME ZONE;

CREATE SEQUENCE IF NOT EXISTS det_event_editing_task_event_editing_task_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_event_editing_task (
    event_editing_task_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_event_editing_task_event_editing_task_id'::regclass),

    event_editing_assignment_id BIGINT NOT NULL,

    task_name CITEXT,

    editor_id BIGINT,

    photos_count BIGINT DEFAULT 0,
    videos_count BIGINT DEFAULT 0,

    priority CITEXT DEFAULT 'Medium',
    task_status CITEXT DEFAULT 'Pending',

    weekly_deadline DATE,
    deadline_time TIME WITHOUT TIME ZONE,

    started_at TIMESTAMP WITHOUT TIME ZONE,
    completed_at TIMESTAMP WITHOUT TIME ZONE,

    remarks TEXT,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_event_editing_task_fk1
        FOREIGN KEY (event_editing_assignment_id)
        REFERENCES public.hdr_event_editing_assignment(event_editing_assignment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_event_editing_task_fk2
        FOREIGN KEY (editor_id)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_event_editing_task_priority_chk
        CHECK (
            priority IN (
                'Low',
                'Medium',
                'High'
            )
        ),

    CONSTRAINT det_event_editing_task_status_chk
        CHECK (
            task_status IN (
                'Pending',
                'Assigned',
                'In Progress',
                'Completed',
                'Rejected'
            )
        ),

    CONSTRAINT det_event_editing_task_qty_chk
        CHECK (
            photos_count >= 0
            AND videos_count >= 0
        )
);

-- Existing deployments: run once against the live database.
-- ALTER TABLE public.det_event_editing_task ADD COLUMN IF NOT EXISTS deadline_time TIME WITHOUT TIME ZONE;


CREATE SEQUENCE IF NOT EXISTS trn_event_editing_task_log_event_editing_task_log_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_event_editing_task_log (
    event_editing_task_log_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_event_editing_task_log_event_editing_task_log_id'::regclass),

    event_editing_task_id BIGINT NOT NULL,

    task_status CITEXT,

    remarks TEXT,

    updated_by BIGINT,

    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    CONSTRAINT trn_event_editing_task_log_fk1
        FOREIGN KEY (event_editing_task_id)
        REFERENCES public.det_event_editing_task(event_editing_task_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_event_editing_task_log_fk2
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_event_editing_task_log_status_chk
        CHECK (
            task_status IN (
                'Pending',
                'Assigned',
                'In Progress',
                'Completed',
                'Rejected'
            )
        )
);


CREATE SEQUENCE IF NOT EXISTS trn_event_payment_event_payment_id START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_event_payment (
    event_payment_id BIGINT PRIMARY KEY
        DEFAULT nextval('trn_event_payment_event_payment_id'::regclass),

    event_id BIGINT NOT NULL,

    amount NUMERIC(12,2) NOT NULL,

    payment_type CITEXT,
    payment_mode CITEXT,

    transaction_id TEXT,

    remarks TEXT,

    paid_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT trn_event_payment_fk1
        FOREIGN KEY (event_id)
        REFERENCES public.hdr_event(event_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_event_payment_fk2
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_event_payment_fk3
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_event_payment_amount_chk
        CHECK (amount > 0),

    CONSTRAINT trn_event_payment_type_chk
        CHECK (
            payment_type IN (
                'Advance',
                'Partial',
                'Final',
                'Refund'
            )
        ),

    CONSTRAINT trn_event_payment_mode_chk
        CHECK (
            payment_mode IN (
                'Cash',
                'UPI',
                'Bank Transfer',
                'Cheque',
                'Credit Card',
                'Debit Card'
            )
        )
);



CREATE SEQUENCE IF NOT EXISTS trn_user_leave_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.trn_user_leave (
    user_leave_id BIGINT PRIMARY KEY DEFAULT nextval('trn_user_leave_id_seq'::regclass),
    user_id BIGINT NOT NULL,
    leave_type CITEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    leave_status CITEXT NOT NULL DEFAULT 'Requested',
    reason TEXT,
    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    status BOOLEAN DEFAULT TRUE,

    CONSTRAINT trn_user_leave_fk1
        FOREIGN KEY (user_id)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_user_leave_fk2
        FOREIGN KEY (created_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_user_leave_fk3
        FOREIGN KEY (updated_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT chk_leave_status
        CHECK (leave_status IN ('Requested', 'Approved', 'Rejected'))
);


ALTER TABLE det_event_equipment_assignment
ADD COLUMN start_date DATE,
ADD COLUMN start_time TIME WITHOUT TIME ZONE,
ADD COLUMN end_date DATE,
ADD COLUMN end_time TIME WITHOUT TIME ZONE;



CREATE SEQUENCE IF NOT EXISTS det_equipment_attachment_attachment_id_seq START WITH 1000;

CREATE TABLE IF NOT EXISTS public.det_equipment_attachment (
    equipment_attachment_id BIGINT PRIMARY KEY
        DEFAULT nextval('det_equipment_attachment_attachment_id_seq'::regclass),

    equipment_id BIGINT NOT NULL,

    attachment_type CITEXT NOT NULL,

    file_name TEXT NOT NULL,

    file_path TEXT NOT NULL,

    remarks TEXT,

    status BOOLEAN DEFAULT TRUE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT det_equipment_attachment_fk1
        FOREIGN KEY (equipment_id)
        REFERENCES mst_equipment(equipment_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT det_equipment_attachment_fk2
        FOREIGN KEY (created_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT det_equipment_attachment_fk3
        FOREIGN KEY (updated_by)
        REFERENCES user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


-- event_type is no longer DB-constrained — see the note near the hdr_event table above.
-- ALTER TABLE hdr_event DROP CONSTRAINT IF EXISTS hdr_event_event_type_chk;


-- enquiry event simplification migration
ALTER TABLE public.hdr_enquiry
ADD COLUMN IF NOT EXISTS occasion CITEXT,
ADD COLUMN IF NOT EXISTS event_type CITEXT,
ADD COLUMN IF NOT EXISTS source_email CITEXT,
ADD COLUMN IF NOT EXISTS source_mobileno CITEXT;

ALTER TABLE public.det_enquiry_event_date
ADD COLUMN IF NOT EXISTS enquiry_id BIGINT;

DO $$
BEGIN
    IF to_regclass('public.det_enquiry_event') IS NOT NULL THEN
        UPDATE public.hdr_enquiry e
        SET occasion = COALESCE(e.occasion, src.occasion), event_type = COALESCE(e.event_type, src.event_type)
        FROM (
            SELECT DISTINCT ON (enquiry_id) enquiry_id, occasion, event_type
            FROM public.det_enquiry_event
            WHERE status = TRUE
            ORDER BY enquiry_id, enquiry_event_id
        ) src
        WHERE e.enquiry_id = src.enquiry_id;

        UPDATE public.det_enquiry_event_date d
        SET enquiry_id = ee.enquiry_id
        FROM public.det_enquiry_event ee
        WHERE d.enquiry_event_id = ee.enquiry_event_id AND d.enquiry_id IS NULL;

        ALTER TABLE public.det_enquiry_event_date
        DROP CONSTRAINT IF EXISTS det_enquiry_event_date_fk1;

        ALTER TABLE public.det_enquiry_event_date
        DROP COLUMN IF EXISTS enquiry_event_id;

        DROP TABLE IF EXISTS public.det_enquiry_event;
        DROP SEQUENCE IF EXISTS public.det_enquiry_event_enquiry_event_id;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'det_enquiry_event_date_fk1'
          AND conrelid = 'public.det_enquiry_event_date'::regclass
    ) THEN
        ALTER TABLE public.det_enquiry_event_date
        ADD CONSTRAINT det_enquiry_event_date_fk1
        FOREIGN KEY (enquiry_id)
        REFERENCES public.hdr_enquiry(enquiry_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE;
    END IF;
END $$;




-- data transfer child table

CREATE SEQUENCE 
public.trn_data_transfer_stage_data_transfer_stage_id_seq
START WITH 1000;

-- Create stage table
CREATE TABLE IF NOT EXISTS public.trn_data_transfer_stage (
    data_transfer_stage_id  BIGINT PRIMARY KEY
        DEFAULT nextval(
            'public.trn_data_transfer_stage_data_transfer_stage_id_seq'::regclass
        ),

    data_transfer_id BIGINT NOT NULL,

    transfer_stage CITEXT NOT NULL,

    stage_status CITEXT NOT NULL DEFAULT 'Pending',

    transferred_by BIGINT,

    completed_at TIMESTAMP WITHOUT TIME ZONE,

    created_by BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),

    updated_by BIGINT,
    updated_at TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT trn_data_transfer_stage_fk1
        FOREIGN KEY (data_transfer_id)
        REFERENCES public.trn_data_transfer(data_transfer_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT trn_data_transfer_stage_fk2
        FOREIGN KEY (transferred_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_data_transfer_stage_fk3
        FOREIGN KEY (created_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_data_transfer_stage_fk4
        FOREIGN KEY (updated_by)
        REFERENCES public.user_details(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT trn_data_transfer_stage_type_chk
        CHECK (
            transfer_stage IN (
                'SSD',
                'Client Hard Disk',
                'Internal Storage'
            )
        ),

    CONSTRAINT trn_data_transfer_stage_status_chk
        CHECK (
            stage_status IN (
                'Pending',
                'In Progress',
                'Completed',
                'Rejected'
            )
        ),

    CONSTRAINT trn_data_transfer_stage_uk
        UNIQUE (
            data_transfer_id,
            transfer_stage
        )
);


ALTER TABLE public.det_event_equipment_tracking
DROP CONSTRAINT IF EXISTS det_event_equipment_tracking_punch_chk;

ALTER TABLE public.det_event_equipment_tracking
ADD CONSTRAINT det_event_equipment_tracking_punch_chk
CHECK (
    event_status IN (
        'Office Check Out',
        'Site Check In',
        'Site Check Out',
        'Office Check In'
    )
);
