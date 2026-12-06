const request = require('supertest');
const { app } = require('../app');

describe('Robust Integration Tests: Todo REST API with Auth', () => {
  let accessToken;
  let createdTodoId;

  // 1. Test Login & Token Retrieval
  test('POST /login should authenticate and return a valid access token', async () => {
    const res = await request(app)
      .post('/login')
      .send({ username: 'admin', password: 'password123' });

    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('accessToken');
    
    // Store token for subsequent tests
    accessToken = res.body.accessToken;
  });

  test('GET / should return welcome message', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('message');
  });

  // 2. Authentication Protection Check
  test('POST /todos should fail with 401 if unauthenticated', async () => {
    const res = await request(app)
      .post('/todos')
      .send({ title: 'Unauthorized Test' });

    expect(res.statusCode).toEqual(401);
  });

  // 3. CRUD Happy Paths
  test('POST /todos should create a new todo item with token (201 Created)', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        title: 'Robust Testing',
        description: 'Testing token retrieval and CRUD workflows',
        state: 'todo'
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.title).toEqual('Robust Testing');
    
    createdTodoId = res.body.id;
  });

  test('GET /todos/:id should retrieve the created todo', async () => {
    const res = await request(app)
      .get(`/todos/${createdTodoId}`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body.id).toEqual(createdTodoId);
  });

  test('GET /todos?state=todo should filter todos by state', async () => {
    const res = await request(app)
      .get('/todos?state=todo')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.statusCode).toEqual(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('PUT /todos/:id should update the todo state', async () => {
    const res = await request(app)
      .put(`/todos/${createdTodoId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ state: 'doing' });

    expect(res.statusCode).toEqual(200);
    expect(res.body.state).toEqual('doing');
  });

  // 4. Error & Validation Checks
  test('POST /todos should fail with 400 if title is missing', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ description: 'No title test' });

    expect(res.statusCode).toEqual(400);
    expect(res.body).toHaveProperty('error', 'Bad Request');
  });

  test('DELETE /todos/:id should delete the todo item successfully', async () => {
    const res = await request(app)
      .delete(`/todos/${createdTodoId}`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('message', 'Deleted successfully');
  });
});