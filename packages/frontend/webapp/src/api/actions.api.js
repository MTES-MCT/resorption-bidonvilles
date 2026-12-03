import { axios } from "@/helpers/axios";

export function addComment(actionId, comment, attachments) {
    const formData = new FormData();
    formData.append("content", JSON.stringify(comment));

    if (attachments?.length) {
        for (let i = 0; i < attachments.length; i += 1) {
            formData.append("attachments", attachments[i]);
        }
    }

    return axios.post(`/actions/${encodeURI(actionId)}/comments`, formData, {
        headers: {
            "Content-Type": "multipart/form-data; charset=utf-8",
        },
    });
}

export function updateComment(actionId, commentId, description) {
    return axios.patch(
        `/actions/${encodeURI(actionId)}/comments/${commentId}`,
        {
            description,
        }
    );
}

export function deleteComment(actionId, commentId, message) {
    return axios.delete(
        `/actions/${encodeURI(actionId)}/comments/${encodeURI(commentId)}`,
        {
            data: { message },
        }
    );
}

export function create(data) {
    return axios.post(`/actions`, data);
}

export function edit(id, data) {
    return axios.patch(`/actions/${encodeURI(id)}`, data);
}

function isEmptyParam(value) {
    return (
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && value.length === 0)
    );
}

/**
 * Télécharge l'export Excel des actions d'une année, avec les filtres de la liste.
 * Les tableaux sont sérialisés par axios sous la forme `topic[]=a&topic[]=b` (comportement par défaut, aucun
 * paramsSerializer dans helpers/axios.js), que le parseur de requête d'Express (qs) restitue en tableau.
 *
 * @param {number|string} year Année de l'export
 * @param {Object} [filters] Filtres actifs de la liste, transmis en paramètres de requête
 * @returns {Promise<import("axios").AxiosResponse<Blob>>} La réponse contenant le fichier Excel
 */
export function exportActions(year, filters = {}) {
    const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => !isEmptyParam(value))
    );

    return axios.get(`/actions/export/excel/${encodeURI(year)}`, {
        params,
        responseType: "blob",
    });
}

export function exportComments() {
    return axios.get("/action-comments/export/csv");
}

export function fetchList(organizationId = null) {
    const params = {};
    if (organizationId !== null) {
        params.organizationId = organizationId;
    }
    return axios.get("/actions", { params });
}

export function fetchOne(actionId) {
    return axios.get(`/actions/${encodeURI(actionId)}`);
}

export function getActionFinancementsReadersByAction(actionId) {
    return axios.get(`/actions/${encodeURI(actionId)}/action-finances-readers`);
}

export function requestPilot(actionId) {
    return axios.get(`/actions/${encodeURI(actionId)}/requestPilot`);
}

export function getActionHistory(actionId) {
    return axios.get(`/actions/${encodeURI(actionId)}/history`);
}
