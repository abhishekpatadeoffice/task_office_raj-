import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonService } from '../../../shared/services/common.service';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

@Component({
    selector: 'app-login-page',
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, PasswordModule, ButtonModule, ToastModule],
    providers: [MessageService],
    templateUrl: './login-page.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './login-page.component.css'
})
export class LoginPageComponent {
  loginForm!: FormGroup;
  showPassword = false;
  isLoggingIn = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private commonServices: CommonService,
    private messageService: MessageService,
    private route: ActivatedRoute,
  ) {}

  ngOnInit() {
    this.loginForm = this.fb.group({
      username: ['', Validators.required],
      password: ['', Validators.required],
    });

    // Set by auth.interceptor.ts when the API answers 401.
    if (this.route.snapshot.queryParamMap.get('reason') === 'expired') {
      setTimeout(() =>
        this.messageService.add({
          severity: 'warn',
          summary: 'Session expired',
          detail: 'Session expired. Please login again.',
        }),
      );
    }
  }

  login() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoggingIn = true;
    const payload = {
      user_name: (this.loginForm.value.username || '').trim(),
      password: this.loginForm.value.password,
    };

    this.commonServices.postData('api/users/login', payload).subscribe({
      next: (res: any) => {
        const userData = res.data;

        // token store
        localStorage.setItem('token', userData.token);

        // user details store
        localStorage.setItem(
          'user',
          JSON.stringify({
            id: userData.id,
            username: userData.user_name,
            roleid: userData.role_id,
            rolename: userData.role_name,
            department_id:userData.department_id,
            department_name:userData.department_name
          }),
        );

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Login successfull',
        });

        // ✅ Every department now has its own live dashboard section, so
        // every department user lands on /dashboard after login instead
        // of being scattered across separate feature pages.
        this.router.navigate(['/dashboard']);

        this.isLoggingIn = false;
      },

      error: (err) => {
        console.log(err);
        this.isLoggingIn = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Invalid credentials',
        });
      },
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  goToForgotPassword() {
    this.router.navigate(['/forgot-password']);
  }
}
