(() => {
          const tabs = [document.getElementById('cms-recovery-photos-tab'), document.getElementById('cms-recovery-articles-tab')];
          const panels = [document.getElementById('cms-media-trash-panel'), document.getElementById('cms-trash-panel')];
          function activate(index, focus = false) {
            tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; panels[i].hidden = i !== index; });
            if (focus) tabs[index].focus();
          }
          tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => activate(i));
            tab.addEventListener('keydown', event => {
              if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
              event.preventDefault();
              activate(event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length, true);
            });
          });
          activate(0);
        })();
      
