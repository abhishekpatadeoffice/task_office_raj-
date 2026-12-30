import query from "../../../util/db.js";

const DEPARTMENT = {
    async createDepartment(req, res) {
        try {
            const { department_name, department_head_id } = req.body;
            const created_by = req.user?.id || null;

            const { rows: duplicate } = await query(
                `SELECT department_id
                 FROM mst_department
                 WHERE department_name = $1 AND status = true`,
                [department_name]
            );

            if (duplicate.length) {
                return res.status(400).json({
                    status: false,
                    message: "Department already exists"
                });
            }

            if (department_head_id) {
                const { rows: headFound } = await query(
                    `SELECT 1
                     FROM user_details
                     WHERE id = $1 AND status = true`,
                    [department_head_id]
                );

                if (!headFound.length) {
                    return res.status(400).json({
                        status: false,
                        message: "Department head does not exist"
                    });
                }
            }

            const { rows } = await query(
                `INSERT INTO mst_department (department_name, department_head_id, created_by)
                 VALUES ($1, $2, $3)
                 RETURNING department_id, department_name, department_head_id, status, created_by, created_at, updated_by, updated_at`,
                [department_name, department_head_id || null, created_by]
            );

            return res.status(201).json({
                status: true,
                message: "Department created successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to create department"
            });
        }
    },

    async getDepartmentList(req, res) {
        try {
            const { search = "", page = 1, limit = 10 } = req.query ;
            const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
            const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
            const offset = (currentPage - 1) * perPage;
            const searchValue = `%${search.trim()}%`;

            const { rows: countRows } = await query(
                `SELECT COUNT(DISTINCT dm.department_id)::int AS total
                 FROM mst_department dm
                 LEFT JOIN user_details ud ON ud.id = dm.department_head_id
                 WHERE dm.status = true AND ($1 = '%%' OR dm.department_name ILIKE $1 OR CONCAT_WS(' ', ud.first_name, ud.middle_name, ud.last_name) ILIKE $1)`,
                [searchValue]
            );

            const total = countRows[0]?.total || 0;

            const { rows } = await query(
                `SELECT dm.department_id, dm.department_name, dm.department_head_id, CONCAT_WS(' ', ud.first_name, ud.middle_name, ud.last_name) AS department_head_name, dm.status, dm.created_by, dm.created_at, dm.updated_by, dm.updated_at
                 FROM mst_department dm
                 LEFT JOIN user_details ud ON ud.id = dm.department_head_id
                 WHERE dm.status = true AND ($1 = '%%' OR dm.department_name ILIKE $1 OR CONCAT_WS(' ', ud.first_name, ud.middle_name, ud.last_name) ILIKE $1)
                 ORDER BY dm.department_id ASC
                 LIMIT $2 OFFSET $3`,
                [searchValue, perPage, offset]
            );

            return res.status(200).json({
                status: true,
                message: "Department list loaded",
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
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get department list"
            });
        }
    },

    async getDepartmentDropdown(req, res) {
        try {
            const { rows } = await query(
                `SELECT department_id AS id, department_name AS name
                 FROM mst_department
                 WHERE status = true
                 ORDER BY department_name ASC`
            );

            return res.status(200).json({
                status: true,
                message: "Department dropdown loaded successfully",
                data: rows
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get department dropdown"
            });
        }
    },

    async getDepartmentById(req, res) {
        try {
            const { department_id } = req.params;

            const { rows } = await query(
                `SELECT dm.department_id, dm.department_name, dm.department_head_id, CONCAT(ud.first_name, ' ', ud.last_name) AS department_head_name, dm.status, dm.created_by, dm.created_at, dm.updated_by, dm.updated_at
                 FROM mst_department dm
                 LEFT JOIN user_details ud ON ud.id = dm.department_head_id
                 WHERE dm.department_id = $1 AND dm.status = true`,
                [department_id]
            );

            if (!rows.length) {
                return res.status(404).json({
                    status: false,
                    message: "Department not found"
                });
            }

            return res.status(200).json({
                status: true,
                message: "Department loaded successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get department"
            });
        }
    },

    async updateDepartment(req, res) {
        try {
            const { department_id } = req.params;
            const { department_name, department_head_id, status } = req.body;
            const updated_by = req.user?.id || null;

            const { rows: found } = await query(
                `SELECT department_id
                 FROM mst_department
                 WHERE department_id = $1`,
                [department_id]
            );

            if (!found.length) {
                return res.status(404).json({
                    status: false,
                    message: "Department not found"
                });
            }

            const { rows: duplicate } = await query(
                `SELECT department_id
                 FROM mst_department
                 WHERE department_name = $1 AND department_id <> $2 AND status = true`,
                [department_name, department_id]
            );

            if (duplicate.length) {
                return res.status(400).json({
                    status: false,
                    message: "Department already exists"
                });
            }

            if (department_head_id) {
                const { rows: headFound } = await query(
                    `SELECT 1
                     FROM user_details
                     WHERE id = $1 AND status = true`,
                    [department_head_id]
                );

                if (!headFound.length) {
                    return res.status(400).json({
                        status: false,
                        message: "Department head does not exist"
                    });
                }
            }

            const { rows } = await query(
                `UPDATE mst_department
                 SET department_name = $1, department_head_id = $2, status = $3, updated_by = $4, updated_at = NOW()
                 WHERE department_id = $5
                 RETURNING department_id, department_name, department_head_id, status, created_by, created_at, updated_by, updated_at`,
                [department_name, department_head_id || null, status, updated_by, department_id]
            );

            return res.status(200).json({
                status: true,
                message: "Department updated successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to update department"
            });
        }
    }
};

export default DEPARTMENT;
