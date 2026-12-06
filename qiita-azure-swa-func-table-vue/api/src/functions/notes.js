const { app } = require('@azure/functions');
const { getUserId } = require('../utils/clientPrincipal');
const notesStorage = require('../services/notesStorage');
const { createJsonResponse, handleNotesRequest } = require('../controllers/notesController');

async function notesHandler(request, context) {
    context.log(`Http function processed request for url "${request.url}"`);

    const principal = getUserId(request);
    if (!principal || !principal.userId) {
        return createJsonResponse({ error: 'Authentication required.' }, 401);
    }

    try {
        return await handleNotesRequest(request, principal.userId, notesStorage);
    } catch (error) {
        context.log('Notes API error', error);
        return createJsonResponse({ error: 'Internal server error.' }, 500);
    }
}

app.http('notes', {
    route: 'notes/{id?}',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    authLevel: 'anonymous',
    handler: notesHandler
});

module.exports = {
    notesHandler // Exporting the handler for testing purposes
};