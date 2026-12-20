import { WySQL } from '@tdrz/wysql'
import './App.css'
import { Repl } from './Repl'

const db = new WySQL()

function App() {
  return (
    <div className="App">
      <Repl db={db} border showTime />
    </div>
  )
}

export default App
