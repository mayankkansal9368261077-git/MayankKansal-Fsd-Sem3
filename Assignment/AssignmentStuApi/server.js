const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());

let students = [
  { id: 1, name: 'Aarav Sharma', age: 20, course: 'Computer Science' },
  { id: 2, name: 'Priya Verma', age: 21, course: 'Information Technology' }
];
let nextId = 3;

//Add a new student
app.post('/students', (req, res) => {
  const { name, age, course } = req.body;
  if (!name || !age || !course) {
    return res.status(400).json({ message: 'Name, age, and course are required' });
  }

  const newStudent = {
    id: nextId++,
    name,
    age,
    course
  };

  students.push(newStudent);
  res.status(201).json(newStudent);
});

//Retrieve all students
app.get('/students', (req, res) => {
  res.status(200).json(students);
});

//Update a student by ID
app.put('/students/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { name, age, course } = req.body;

  const student = students.find(s => s.id === id);
  if (!student) {
    return res.status(404).json({ message: 'Student not found' });
  }

  if (name !== undefined) student.name = name;
  if (age !== undefined) student.age = age;
  if (course !== undefined) student.course = course;

  res.status(200).json(student);
});

//Delete a student
app.delete('/students/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = students.findIndex(s => s.id === id);

  if (index === -1) {
    return res.status(404).json({ message: 'Student not found' });
  }

  const deletedStudent = students.splice(index, 1);
  res.status(200).json({ message: 'Student deleted', student: deletedStudent[0] });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
