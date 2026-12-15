document.querySelectorAll('.task, .setup-prompt').forEach(task=>{
  const button=task.querySelector('button'), prompt=task.querySelector('.prompt')
  const status=task.querySelector('[role=status]')
  button.hidden=false
  button.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(prompt.textContent.trim())
      status.textContent='Copied. Paste into your AI.'
    }catch{
      task.querySelector('details').open=true
      prompt.focus()
      const selection=window.getSelection()
      selection.selectAllChildren(prompt)
      status.textContent='Copy the selected prompt, then paste it into your AI.'
    }
  })
})
