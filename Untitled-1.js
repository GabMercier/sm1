<script>
(function() {
  'use strict';

  function initializeLoginCustomization() {
    // Hide tabs
    const navTabs = document.querySelector('.nav.nav-tabs.nav-account');
    if (navTabs) {
      navTabs.style.display = 'none';
    }

    // Hide the external column initially - we'll integrate it into the main form
    const externalLoginColumn = document.querySelector('.col-md-6:has(#external-login-heading)');
    if (externalLoginColumn) {
      externalLoginColumn.style.display = 'none';
    }

    // Center the local login column
    const localLoginColumn = document.querySelector('.col-md-6:has(#local-login-heading)');
    if (localLoginColumn) {
      localLoginColumn.classList.remove('col-md-6');
      localLoginColumn.classList.add('col-md-8', 'col-lg-6', 'mx-auto');
    }

    // Update main heading
    const heading = document.querySelector('#local-login-heading .xrm-attribute-value');
    if (heading) {
      heading.textContent = 'Authentification';
    }

    const portalForm = document.querySelector('.portal-form');

    // Create LOA2 panel (email + validate)
    let loa2Panel;
    if (portalForm) {
      loa2Panel = document.createElement('div');
      loa2Panel.className = 'loa2-panel';
      loa2Panel.style.display = 'none'; // hidden by default

      loa2Panel.innerHTML = `
        <div class="mb-3">
          <label for="loa2-email" class="control-label">
            Adresse courriel utilisée pour ce compte
          </label>
          <input type="email" id="loa2-email" class="form-control" autocomplete="email" />
        </div>
        <div class="mb-3">
          <button type="button" id="loa2-validate" class="btn btn-primary w-100">
            Valider et continuer
          </button>
        </div>
        <div id="loa2-message" class="text-danger" style="display:none;"></div>
      `;

      // Create level selector (before the form fields)
      const levelSelector = document.createElement('div');
      levelSelector.className = 'level-selector';
      levelSelector.innerHTML = `
        <div class="level-toggle">
          <button type="button" class="level-button active" data-level="loa1">
            <span class="level-label">Niveau 1</span>
            <span class="level-description">Compte LOA1</span>
          </button>
          <button type="button" class="level-button" data-level="loa2">
            <span class="level-label">Niveau 2</span>
            <span class="level-description">Compte LOA2</span>
          </button>
        </div>
      `;

      // Insert selector before first row, and LOA2 panel after it
      const firstRow = portalForm.querySelector('.row');
      if (firstRow) {
        portalForm.insertBefore(levelSelector, firstRow);
        portalForm.insertBefore(loa2Panel, firstRow.nextSibling);
      }
    }

    // Update field labels
    const usernameLabel = document.querySelector('label[for="Username"] .xrm-attribute-value');
    if (usernameLabel) {
      usernameLabel.textContent = 'Adresse courriel';
    }

    const passwordLabel = document.querySelector('label[for="PasswordValue"] .xrm-attribute-value');
    if (passwordLabel) {
      passwordLabel.textContent = 'Mot de passe';
    }

    const rememberMeLabel = document.querySelector('label[for="RememberMe"] .xrm-attribute-value');
    if (rememberMeLabel) {
      rememberMeLabel.textContent = 'Se souvenir de moi';
    }

    const signInButton = document.querySelector('#submit-signin-local');
    if (signInButton) {
      signInButton.textContent = 'Se connecter';
      signInButton.title = 'Se connecter';
    }

    const forgotPasswordLink = document.querySelector('a[href*="/ForgotPassword"]');
    if (forgotPasswordLink) {
      forgotPasswordLink.textContent = 'Mot de passe oublié?';
    }

    // Cache LOA2 specific elements
    const loa2EmailInput = document.getElementById('loa2-email');
    const loa2ValidateButton = document.getElementById('loa2-validate');
    const loa2Message = document.getElementById('loa2-message');

    // All rows of the local form (username/password/etc.)
    const localFormRows = document.querySelectorAll('.portal-form .row');

    // Handle level switching
    const levelButtons = document.querySelectorAll('.level-button');

    function showLoa1() {
      // Show local login form rows
      localFormRows.forEach(row => {
        row.style.display = '';
      });
      // Hide LOA2 panel
      if (loa2Panel) {
        loa2Panel.style.display = 'none';
      }
      if (loa2Message) {
        loa2Message.style.display = 'none';
        loa2Message.textContent = '';
      }
    }

    function showLoa2() {
      // Hide local login form rows (username/password/etc.)
      localFormRows.forEach(row => {
        row.style.display = 'none';
      });
      // Show LOA2 email panel
      if (loa2Panel) {
        loa2Panel.style.display = '';
      }
      if (loa2EmailInput) {
        // Prefill from Username if present
        const usernameInput = document.getElementById('Username');
        if (usernameInput && usernameInput.value && !loa2EmailInput.value) {
          loa2EmailInput.value = usernameInput.value;
        }
        loa2EmailInput.focus();
      }
    }

    levelButtons.forEach(button => {
      button.addEventListener('click', function() {
        const level = this.getAttribute('data-level');

        // Update active state
        levelButtons.forEach(btn => btn.classList.remove('active'));
        this.classList.add('active');

        if (level === 'loa1') {
          showLoa1();
        } else {
          showLoa2();
        }
      });
    });

    // Call cloud flow on LOA2 validate
    if (loa2ValidateButton && loa2EmailInput) {
      loa2ValidateButton.addEventListener('click', function() {
        const email = loa2EmailInput.value.trim();

        if (!email) {
          if (loa2Message) {
            loa2Message.textContent = 'Veuillez entrer votre adresse courriel.';
            loa2Message.style.display = 'block';
          }
          return;
        }

        if (loa2Message) {
          loa2Message.textContent = 'Vérification en cours...';
          loa2Message.style.display = 'block';
          loa2Message.classList.remove('text-success');
          loa2Message.classList.add('text-danger');
        }

        // URL of your flow added to the site (must match the registered cloud flow) [page:1]
        var flowUrl = '/_api/cloudflow/v1.0/trigger/8a64c529-2de0-f011-8406-000d3ae9a534';

        // Payload: text parameter named "email"
        var payload = {
          eventData: JSON.stringify({
            email: email
          })
        }; // structure aligned with docs sample [page:1]

        shell
          .ajaxSafePost({
            type: 'POST',
            url: flowUrl,
            data: payload
          })
          .done(function(response) {
            console.log('RAW RESPONSE:', response); 
            console.log('RESPONSE TYPE:', typeof response); 
            // response is text if flow uses "Respond to Power Pages"; parse it [web:18][page:1]
            let result;
            try {
              result = typeof response === 'string' ? JSON.parse(response) : response;
              console.log('PARSED RESULT:', result);
            } catch (e) {
              console.error('Parse error:', e, response);
              if (loa2Message) {
                loa2Message.textContent = 'Une erreur est survenue lors de la vérification.';
              }
              return;
            }

            // DEBUG: Show ALL keys in response
  console.log('Response keys:', Object.keys(result || {})); 
  const arrive = !!result.arrive; 
  console.log('arrive value:', arrive); 

            if (arrive) {
              // User is allowed for LOA2 → redirect to external auth
              if (loa2Message) {
                loa2Message.textContent = '';
                loa2Message.style.display = 'none';
              }

              const loa2Button = document.querySelector('button[name="provider"]');
              if (loa2Button) {
                loa2Button.click();
              } else {
                // Fallback: hard-coded external login URL (adapt as needed)
                window.location.href =
                  '/fr-FR/Account/Login/ExternalLogin?provider=https://RAMQPrototypePortail.ciamlogin.com/133f6948-b87e-4121-a167-7194edab65cd/';
              }
            } else {
              // Not allowed yet – show message and stay on LOA2 panel
              if (loa2Message) {
                loa2Message.textContent =
                  'Vous pourrez être authentifié au niveau 2 une fois arrivé au pays. Pour l’instant, utilisez le niveau 1.';
                loa2Message.style.display = 'block';
              }
            }
          })
          .fail(function() {
            if (loa2Message) {
              loa2Message.textContent = 'Impossible de contacter le service de vérification. Réessayez plus tard.';
              loa2Message.style.display = 'block';
            }
          });
      });
    }

    // Apply Quebec government styling
    const style = document.createElement('style');
    style.textContent = `
      /* Main container */
      #content-container {
        background-color: #f5f5f5;
        min-height: 100vh;
        padding: 3rem 0;
      }

      /* Form container */
      .portal-form {
        max-width: 100%;
        margin: 0;
        padding: 2.5rem;
        background: #ffffff;
        border-radius: 0;
        box-shadow: none;
        border: 1px solid #e0e0e0;
      }

      /* Main heading */
      #local-login-heading {
        color: #333333;
        font-weight: 600;
        font-size: 1.5rem;
        margin-bottom: 2rem;
        padding-bottom: 0.75rem;
        border-bottom: 3px solid hsl(205, 92%, 31%);
        display: block;
        width: 100%;
      }

      /* Level selector container */
      .level-selector {
        margin-bottom: 2rem;
      }

      /* Level toggle buttons */
      .level-toggle {
        display: flex;
        gap: 1rem;
        margin-bottom: 2rem;
      }

      .level-button {
        flex: 1;
        background: #f9f9f9;
        border: 2px solid #d0d0d0;
        padding: 1.25rem 1rem;
        cursor: pointer;
        transition: all 0.2s;
        text-align: center;
        border-radius: 0;
      }

      .level-button:hover {
        background: #ffffff;
        border-color: hsl(205, 92%, 31%);
      }

      .level-button.active {
        background: #ffffff;
        border-color: hsl(205, 92%, 31%);
        border-width: 3px;
        box-shadow: 0 0 0 3px hsla(205, 92%, 31%, 0.15);
      }

      .level-label {
        display: block;
        font-weight: 600;
        font-size: 1.1rem;
        color: #333333;
        margin-bottom: 0.25rem;
      }

      .level-description {
        display: block;
        font-size: 0.85rem;
        color: #666666;
      }

      .level-button.active .level-label {
        color: hsl(205, 92%, 31%);
      }

      /* LOA2 panel */
      .loa2-panel {
        margin-bottom: 2rem;
      }

      /* Labels */
      .portal-form label {
        color: #333333;
        font-weight: 600;
        font-size: 0.9rem;
        margin-bottom: 0.5rem;
      }

      .portal-form label.required::after {
        display: none;
      }

      /* Input fields */
      .portal-form .form-control {
        border: 1px solid #d0d0d0;
        border-radius: 0;
        padding: 0.75rem;
        font-size: 1rem;
        background-color: #f9f9f9;
        transition: all 0.2s;
      }

      .portal-form .form-control:focus {
        border-color: hsl(205, 92%, 31%);
        outline: none;
        box-shadow: 0 0 0 3px hsla(205, 92%, 31%, 0.15);
        background-color: #ffffff;
      }

      /* Checkbox */
      .portal-form .checkbox label {
        font-weight: 400;
        font-size: 0.9rem;
      }

      /* Primary button */
      #submit-signin-local {
        background-color: hsl(205, 92%, 31%);
        border: none;
        color: white;
        padding: 0.75rem 2rem;
        font-weight: 600;
        border-radius: 0;
        font-size: 1rem;
        transition: background-color 0.2s;
        width: 100%;
        margin-bottom: 1rem;
      }

      #submit-signin-local:hover {
        background-color: hsl(205, 92%, 25%);
      }

      /* Secondary button */
      .portal-form a.btn-default {
        color: hsl(205, 92%, 31%);
        border: 1px solid hsl(205, 92%, 31%);
        padding: 0.75rem 2rem;
        border-radius: 0;
        text-decoration: none;
        font-weight: 600;
        font-size: 1rem;
        transition: all 0.2s;
        display: inline-block;
        text-align: center;
        width: 100%;
      }

      .portal-form a.btn-default:hover {
        background-color: hsl(205, 92%, 31%);
        color: white;
      }

      /* Hide validation summary when empty */
      .validation-summary-valid {
        display: none !important;
      }

      /* Error messages */
      .alert-danger {
        background-color: #fef3f2;
        border: 1px solid #e74c3c;
        border-radius: 0;
        color: #c0392b;
        padding: 1rem;
        margin-bottom: 1.5rem;
      }

      /* Row spacing */
      .portal-form .row.mb-3 {
        margin-bottom: 1.5rem !important;
      }

      /* Responsive */
      @media (max-width: 768px) {
        .portal-form {
          padding: 1.5rem;
        }

        #local-login-heading {
          font-size: 1.25rem;
        }

        .level-toggle {
          flex-direction: column;
          gap: 0.75rem;
        }

        .level-button {
          padding: 1rem;
        }
      }
    `;
    document.head.appendChild(style);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeLoginCustomization);
  } else {
    initializeLoginCustomization();
  }
})();
      /* end*/
</script>