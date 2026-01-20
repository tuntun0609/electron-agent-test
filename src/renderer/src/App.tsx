import { ChatContainer } from './components/chat'

function App(): React.JSX.Element {
  return (
    <div className="h-screen w-screen overflow-hidden bg-gray-50 dark:bg-gray-950">
      <ChatContainer />
    </div>
  )
}

export default App
