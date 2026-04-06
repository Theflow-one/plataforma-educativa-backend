import express, { Request, Response } from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = 'mi_llave_secreta_super_segura_2026';

// Configuración de Base de Datos (Alineada con nuestro Docker puerto 3307)
const dbConfig = {
  host: '127.0.0.1', 
  port: 3307,
  user: 'root',
  password: 'admin_password',
  database: 'plataforma_db'
};

// --- 1. RUTA DE INICIALIZACIÓN (Ejecútamos una vez en el navegador para crear las tablas del equipo 12 ) ---
app.get('/setup-db', async (req: Request, res: Response) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    
    // Crear/Actualizar tabla de Usuarios para incluir Roles
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS User (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        rol VARCHAR(50) DEFAULT 'estudiante'
      )
    `);

    // Intentar añadir la columna rol por si la tabla ya existía sin ella
    try {
      await connection.execute(`ALTER TABLE User ADD COLUMN rol VARCHAR(50) DEFAULT 'estudiante'`);
    } catch (e) { /* Columna ya existe */ }

    // Crear tabla de Cursos (Requisito punto 10)
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS Cursos (
        id VARCHAR(255) PRIMARY KEY,
        nombre VARCHAR(255) NOT NULL,
        descripcion TEXT
      )
    `);
    
    await connection.end();
    res.send("Base de datos configurada con éxito. Equipo de programacion 12 /auth y /cursos.");
  } catch (error) {
    res.status(500).send("Error configurando la base de datos: " + error);
  }
});

// --- 2. PRUEBA DE VIDA (Health Check) ---
app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'ok', 
    message: 'Servidor de Plataforma Educativa Activo',
    miembro: 'Participante 1 - Backend' 
  });
});

// --- 3. GESTOR DE USUARIOS DE NUESTRA APP: REGISTRO ---
app.post('/auth/register', async (req: Request, res: Response) => {
  const { email, password, name, rol } = req.body;
  try {
    const connection = await mysql.createConnection(dbConfig);
    const hashedPassword = await bcrypt.hash(password, 10);
    const userRole = rol || 'estudiante'; 

    await connection.execute(
      'INSERT INTO User (id, email, password, name, rol) VALUES (?, ?, ?, ?, ?)',
      [crypto.randomUUID(), email, hashedPassword, name, userRole]
    );
    
    await connection.end();
    res.status(201).json({ message: "Usuario creado correctamente", rol: userRole });
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: "Error al registrar usuario. ¿El email ya existe?" });
  }
});

// --- 4. GESTOR DE USUARIOS: LOGIN ---
app.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows]: any = await connection.execute('SELECT * FROM User WHERE email = ?', [email]);
    await connection.end();

    const user = rows[0];
    if (user && await bcrypt.compare(password, user.password)) {
      const token = jwt.sign({ userId: user.id, rol: user.rol }, JWT_SECRET, { expiresIn: '8h' });
      res.json({ 
        token, 
        user: { email: user.email, name: user.name, rol: user.rol } 
      });
    } else {
      res.status(401).json({ error: "Credenciales inválidas" });
    }
  } catch (error) {
    res.status(500).json({ error: "Error de servidor en el login" });
  }
});

// --- 5. GESTOR DE CURSOS (Requisito Académico) ---
app.get('/cursos', async (req: Request, res: Response) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    const [rows] = await connection.execute('SELECT * FROM Cursos');
    await connection.end();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener cursos" });
  }
});

app.post('/cursos', async (req: Request, res: Response) => {
  const { nombre, descripcion } = req.body;
  try {
    const connection = await mysql.createConnection(dbConfig);
    await connection.execute(
      'INSERT INTO Cursos (id, nombre, descripcion) VALUES (?, ?, ?)',
      [crypto.randomUUID(), nombre, descripcion]
    );
    await connection.end();
    res.status(201).json({ message: "Curso creado exitosamente" });
  } catch (error) {
    res.status(400).json({ error: "Error al crear curso" });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`\n SERVIDOR FUNCIONANDO`);
  console.log(`URL BASE: http://127.0.0.1:${PORT}`);
  console.log(` EJECUTA ESTO PRIMERO: http://127.0.0.1:${PORT}/setup-db\n`);
});
