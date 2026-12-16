const toggle = document.querySelector('.nav-toggle')
if (toggle) {
  toggle.hidden = false
  const setMenu = open => {
    toggle.setAttribute('aria-expanded', String(open))
    toggle.textContent = open ? 'Close' : 'Menu'
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'))
  toggle.parentElement.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false)
      toggle.focus()
    }
  })
}

document.querySelectorAll('.task, .setup-prompt').forEach(task=>{
  const button=task.querySelector('button'), prompt=task.querySelector('.prompt')
  const status=task.querySelector('[role=status]')
  button.hidden=false
  button.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(prompt.textContent.trim())
      status.textContent='Copied. Paste into your AI.'
      const key = task.dataset.task
      window.captureSiteEvent?.(key === 'setup' ? 'setup_prompt_copy' : 'prompt_copy', key)
    }catch{
      task.querySelector('details').open=true
      prompt.focus()
      const selection=window.getSelection()
      selection.selectAllChildren(prompt)
      status.textContent='Copy the selected prompt, then paste it into your AI.'
    }
  })
})
