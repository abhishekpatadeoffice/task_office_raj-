import query from "../../../util/db.js";

const SKILLSET = {
    async createSkillset(req, res) {
        try {
            const { skillset_name, description, equipment_ids = [] } = req.body;
            const created_by = req.user?.id || null;

            await query("BEGIN");

            const { rows: existingSkillset } = await query(
                `SELECT skillset_id
                 FROM mst_skillset
                 WHERE skillset_name = $1`,
                [skillset_name]
            );

            if (existingSkillset.length) {
                await query("ROLLBACK");
                return res.status(400).json({
                    status: false,
                    message: "Skillset already exists"
                });
            }

            if (equipment_ids.length) {
                const { rows: equipmentRows } = await query(
                    `SELECT equipment_id
                     FROM mst_equipment
                     WHERE equipment_id = ANY($1::bigint[])`,
                    [equipment_ids]
                );

                if (equipmentRows.length !== equipment_ids.length) {
                    await query("ROLLBACK");
                    return res.status(400).json({
                        status: false,
                        message: "One or more equipment does not exist"
                    });
                }
            }

            const { rows: skillsetRows } = await query(
                `INSERT INTO mst_skillset (skillset_name, description, created_by)
                 VALUES ($1, $2, $3)
                 RETURNING skillset_id, skillset_name, description, status, created_by, created_at, updated_by, updated_at`,
                [skillset_name, description || null, created_by]
            );

            const skillset = skillsetRows[0];

            for (const equipment_id of equipment_ids) {
                await query(
                    `INSERT INTO map_skillset_equipment (skillset_id, equipment_id, created_by)
                     VALUES ($1, $2, $3)
                     ON CONFLICT (skillset_id, equipment_id) DO NOTHING`,
                    [skillset.skillset_id, equipment_id, created_by]
                );
            }

            await query("COMMIT");

            return res.status(201).json({
                status: true,
                message: "Skillset created successfully",
                data: {
                    ...skillset,
                    equipment_ids
                }
            });
        } catch (error) {
            try {
                await query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Create skillset rollback failed:", rollbackError);
            }
            console.error("createSkillset error:", error);

            return res.status(500).json({
                status: false,
                message: "Unable to create skillset"
            });
        }
    },

    async getAllSkillsets(req, res) {
        try {
            const { search = "", page = 1, limit = 10 } = req.body;
            const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
            const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
            const offset = (currentPage - 1) * perPage;
            const searchValue = `%${search.trim()}%`;

            const countQuery = await query(
                `SELECT COUNT(*)::int AS total
                 FROM mst_skillset s
                 WHERE s.status = true AND ($1 = '%%' OR s.skillset_name ILIKE $1 OR s.description ILIKE $1)`,
                [searchValue]
            );

            const total = countQuery.rows[0]?.total || 0;

            const { rows } = await query(
                `SELECT s.skillset_id, s.skillset_name, s.description, s.status, s.created_by, s.created_at, s.updated_by, s.updated_at, COALESCE(equipment.equipment_names, '[]'::json) AS equipment_names, COALESCE(equipment.equipment_count, 0)::int AS equipment_count
                 FROM mst_skillset s
                 LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('equipment_name', item.equipment_name, 'count', item.count) ORDER BY item.equipment_name) AS equipment_names, COALESCE(SUM(item.count), 0)::int AS equipment_count
                    FROM (
                        SELECT e.equipment_name, COUNT(mse.equipment_id)::int AS count
                        FROM map_skillset_equipment mse
                        JOIN mst_equipment e ON e.equipment_id = mse.equipment_id AND e.status = true
                        WHERE mse.skillset_id = s.skillset_id AND mse.status = true
                        GROUP BY e.equipment_name
                    ) item
                 ) equipment ON TRUE
                 WHERE s.status = true AND ($1 = '%%' OR s.skillset_name ILIKE $1 OR s.description ILIKE $1)
                 ORDER BY s.skillset_id DESC
                 LIMIT $2 OFFSET $3`,
                [searchValue, perPage, offset]
            );

            return res.status(200).json({
                status: true,
                message: "Skillsets fetched successfully",
                data: rows,
                pagination: {
                    total,
                    page: currentPage,
                    limit: perPage,
                    total_pages: Math.ceil(total / perPage),
                    has_next_page: currentPage < Math.ceil(total / perPage),
                    has_previous_page: currentPage > 1
                }
            });
        } catch (error) {
            console.error("getAllSkillsets error:", error);

            return res.status(500).json({
                status: false,
                message: "Unable to get skillsets"
            });
        }
    },
    async getAllSkillForDropdown(req, res) {
        try {
            const { rows } = await query(
                `SELECT skillset_id, skillset_name
                 FROM mst_skillset
                 WHERE status = true
                 ORDER BY skillset_name ASC`
            );

            return res.status(200).json({
                status: true,
                message: "Skillsets fetched successfully",
                data: rows
            });
        } catch (error) {
            console.error("getAllSkillForDropdown error:", error);

            return res.status(500).json({
                status: false,
                message: "Unable to get skillsets"
            });
        }
    },


    async getSkillsetById(req, res) {
        try {
            const { skillset_id } = req.params;

            const { rows } = await query(
                `SELECT s.skillset_id, s.skillset_name, s.description, s.status, s.created_by, s.created_at, s.updated_by, s.updated_at, COALESCE(ARRAY_AGG(DISTINCT mse.equipment_id) FILTER (WHERE mse.equipment_id IS NOT NULL AND mse.status = true), '{}') AS equipment_ids, COUNT(DISTINCT mse.equipment_id) FILTER (WHERE mse.status = true) AS equipment_count
                 FROM mst_skillset s
                 LEFT JOIN map_skillset_equipment mse ON mse.skillset_id = s.skillset_id
                 WHERE s.skillset_id = $1 AND s.status = true
                 GROUP BY s.skillset_id, s.skillset_name, s.description, s.status, s.created_by, s.created_at, s.updated_by, s.updated_at`,
                [skillset_id]
            );

            if (!rows.length) {
                return res.status(404).json({
                    status: false,
                    message: "Skillset not found"
                });
            }

            return res.status(200).json({
                status: true,
                message: "Skillset details fetched successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error("getSkillsetById error:", error);

            return res.status(500).json({
                status: false,
                message: "Unable to get skillset"
            });
        }
    },

    async updateSkillset(req, res) {
        try {
            const { skillset_id } = req.params;
            const { skillset_name, description, status, equipment_ids = [] } = req.body;
            const updated_by = req.user?.id || null;

            await query("BEGIN");

            const { rows: existingSkillset } = await query(
                `SELECT skillset_id
                 FROM mst_skillset
                 WHERE skillset_id = $1`,
                [skillset_id]
            );

            if (!existingSkillset.length) {
                await query("ROLLBACK");
                return res.status(404).json({
                    status: false,
                    message: "Skillset not found"
                });
            }

            const { rows: duplicateSkillset } = await query(
                `SELECT skillset_id
                 FROM mst_skillset
                 WHERE skillset_name = $1 AND skillset_id <> $2`,
                [skillset_name, skillset_id]
            );

            if (duplicateSkillset.length) {
                await query("ROLLBACK");
                return res.status(400).json({
                    status: false,
                    message: "Skillset already exists"
                });
            }

            if (equipment_ids.length) {
                const { rows: equipmentRows } = await query(
                    `SELECT equipment_id
                     FROM mst_equipment
                     WHERE equipment_id = ANY($1::bigint[])`,
                    [equipment_ids]
                );

                if (equipmentRows.length !== equipment_ids.length) {
                    await query("ROLLBACK");
                    return res.status(400).json({
                        status: false,
                        message: "One or more equipment does not exist"
                    });
                }
            }

            const { rows: updatedRows } = await query(
                `UPDATE mst_skillset
                 SET skillset_name = $1, description = $2, status = $3, updated_by = $4, updated_at = NOW()
                 WHERE skillset_id = $5
                 RETURNING skillset_id, skillset_name, description, status, created_by, created_at, updated_by, updated_at`,
                [skillset_name, description || null, status, updated_by, skillset_id]
            );

            await query(
                `DELETE FROM map_skillset_equipment
                 WHERE skillset_id = $1`,
                [skillset_id]
            );

            for (const equipment_id of equipment_ids) {
                await query(
                    `INSERT INTO map_skillset_equipment (skillset_id, equipment_id, created_by, updated_by, updated_at)
                     VALUES ($1, $2, $3, $4, NOW())
                     ON CONFLICT (skillset_id, equipment_id) DO UPDATE SET status = true, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
                    [skillset_id, equipment_id, updated_by, updated_by]
                );
            }

            await query("COMMIT");

            return res.status(200).json({
                status: true,
                message: "Skillset updated successfully",
                data: {
                    ...updatedRows[0],
                    equipment_ids
                }
            });
        } catch (error) {
            try {
                await query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Update skillset rollback failed:", rollbackError);
            }
            console.error("updateSkillset error:", error);

            return res.status(500).json({
                status: false,
                message: "Unable to update skillset"
            });
        }
    }
};

export default SKILLSET;
