const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const usersFile = path.join(__dirname, 'data', 'users.json');
const registrationsFile = path.join(__dirname, 'data', 'registrations.json');

const viagem = {
  destino: 'Praia da Enseada - Guarujá/SP',
  data: '17/01/2027',
  saida: '05:30',
  retorno: '20:00',
  valor: 'R$ 180,00',
  vagas: 40,
  incluso: ['Transporte ida e volta', 'Kit lanche', 'Seguro viagem básico']
};

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'viagem-praia-segredo-escolar',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 2 }
  })
);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return [];
  }
}

function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

app.get('/', (req, res) => {
  if (req.session.user) return res.redirect('/inicio');
  res.redirect('/login');
});

app.get('/login', (req, res) => {
  res.render('login', { erro: null, mensagem: null });
});

app.post('/login', (req, res) => {
  const { email, senha } = req.body;
  const users = readJson(usersFile);

  const user = users.find(
    (item) =>
      item.email.toLowerCase() === email.trim().toLowerCase() &&
      item.senha === hashPassword(senha)
  );

  if (!user) {
    return res.status(401).render('login', {
      erro: 'E-mail ou senha inválidos.',
      mensagem: null
    });
  }

  req.session.user = {
    id: user.id,
    nome: user.nome,
    email: user.email
  };

  res.redirect('/inicio');
});

app.get('/cadastro', (req, res) => {
  res.render('cadastro', { erro: null });
});

app.post('/cadastro', (req, res) => {
  const { nome, email, senha, confirmarSenha } = req.body;

  if (!nome || !email || !senha || !confirmarSenha) {
    return res.status(400).render('cadastro', {
      erro: 'Preencha todos os campos.'
    });
  }

  if (senha.length < 4) {
    return res.status(400).render('cadastro', {
      erro: 'A senha precisa ter pelo menos 4 caracteres.'
    });
  }

  if (senha !== confirmarSenha) {
    return res.status(400).render('cadastro', {
      erro: 'As senhas não são iguais.'
    });
  }

  const users = readJson(usersFile);

  const emailJaExiste = users.some(
    (item) => item.email.toLowerCase() === email.trim().toLowerCase()
  );

  if (emailJaExiste) {
    return res.status(400).render('cadastro', {
      erro: 'Este e-mail já está cadastrado.'
    });
  }

  const newUser = {
    id: Date.now().toString(),
    nome: nome.trim(),
    email: email.trim(),
    senha: hashPassword(senha)
  };

  users.push(newUser);
  saveJson(usersFile, users);

  req.session.user = {
    id: newUser.id,
    nome: newUser.nome,
    email: newUser.email
  };

  res.redirect('/inicio');
});

app.get('/inicio', requireLogin, (req, res) => {
  const registrations = readJson(registrationsFile);

  const inscrito = registrations.some(
    (item) => item.userId === req.session.user.id
  );

  res.render('inicio', {
    usuario: req.session.user,
    viagem,
    inscrito
  });
});

app.get('/inscricao', requireLogin, (req, res) => {
  const registrations = readJson(registrationsFile);

  const existente = registrations.find(
    (item) => item.userId === req.session.user.id
  );

  res.render('inscricao', {
    usuario: req.session.user,
    viagem,
    erro: null,
    existente
  });
});

app.post('/inscricao', requireLogin, (req, res) => {
  const {
    nomeCompleto,
    idade,
    telefone,
    documento,
    pagamento,
    emergencia,
    observacoes,
    termos
  } = req.body;

  if (
    !nomeCompleto ||
    !idade ||
    !telefone ||
    !documento ||
    !pagamento ||
    !emergencia ||
    termos !== 'on'
  ) {
    return res.status(400).render('inscricao', {
      usuario: req.session.user,
      viagem,
      erro: 'Preencha os campos obrigatórios e aceite os termos.',
      existente: req.body
    });
  }

  const registrations = readJson(registrationsFile);

  const index = registrations.findIndex(
    (item) => item.userId === req.session.user.id
  );

  const registration = {
    id: index >= 0 ? registrations[index].id : Date.now().toString(),
    userId: req.session.user.id,
    nomeCompleto: nomeCompleto.trim(),
    idade: Number(idade),
    telefone: telefone.trim(),
    documento: documento.trim(),
    pagamento,
    emergencia: emergencia.trim(),
    observacoes: observacoes ? observacoes.trim() : '',
    dataInscricao: new Date().toISOString()
  };

  if (index >= 0) {
    registrations[index] = registration;
  } else {
    registrations.push(registration);
  }

  saveJson(registrationsFile, registrations);
  res.redirect('/confirmacao');
});

app.get('/confirmacao', requireLogin, (req, res) => {
  const registrations = readJson(registrationsFile);

  const inscricao = registrations.find(
    (item) => item.userId === req.session.user.id
  );

  if (!inscricao) return res.redirect('/inscricao');

  res.render('confirmacao', {
    usuario: req.session.user,
    viagem,
    inscricao
  });
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

app.use((req, res) => {
  res.status(404).render('404');
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
