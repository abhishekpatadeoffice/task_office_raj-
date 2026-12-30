import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { CommonService } from '../../../shared/services/common.service';

type ForgotPasswordStep = 'email' | 'otp' | 'reset';

@Component({
    selector: 'app-forgot-password',
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, ButtonModule, ToastModule],
    providers: [MessageService],
    templateUrl: './forgot-password.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './forgot-password.component.css'
})
export class ForgotPasswordComponent {
  step: ForgotPasswordStep = 'email';

  emailForm!: FormGroup;
  otpForm!: FormGroup;
  resetForm!: FormGroup;

  isSendingOtp = false;
  isVerifyingOtp = false;
  isResetting = false;

  showPassword = false;
  showConfirmPassword = false;

  maskedEmail = '';
  // Real email is kept separately from the display-only masked version,
  // since it must be re-sent in the verify/reset API calls.
  private email = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private messageService: MessageService,
    private commonService: CommonService,
  ) {}

  ngOnInit() {
    this.emailForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
    });

    this.otpForm = this.fb.group({
      otp: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(6)]],
    });

    this.resetForm = this.fb.group(
      {
        newPassword: ['', [Validators.required, Validators.minLength(6)]],
        confirmPassword: ['', Validators.required],
      },
      { validators: this.passwordsMatchValidator },
    );
  }

  private passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
    const newPassword = group.get('newPassword')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;

    return newPassword && confirmPassword && newPassword !== confirmPassword
      ? { mismatch: true }
      : null;
  }

  private maskEmail(email: string): string {
    const [name, domain] = email.split('@');
    if (!name || !domain) return email;

    const visible = name.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(name.length - 2, 2))}@${domain}`;
  }

  private showError(err: any, fallback: string) {
    const detail =
      (err?.error?.errors?.length && err.error.errors[0]) ||
      err?.error?.message ||
      fallback;

    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail,
    });
  }

  // ============================================================
  // STEP 1 — Send OTP
  // POST api/users/sendForgotPasswordOtp   body: { email }
  // ============================================================
  sendOtp() {
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }

    this.isSendingOtp = true;
    this.email = this.emailForm.value.email;

    const payload = { email: this.email };

    this.commonService.postData('api/users/sendForgotPasswordOtp', payload).subscribe({
      next: () => {
        this.isSendingOtp = false;
        this.maskedEmail = this.maskEmail(this.email);
        this.step = 'otp';

        this.messageService.add({
          severity: 'success',
          summary: 'OTP Sent',
          detail: `A verification code has been sent to ${this.maskedEmail}`,
        });
      },
      error: (err) => {
        this.isSendingOtp = false;
        this.showError(err, 'Failed to send OTP. Please try again.');
      },
    });
  }

  changeEmail() {
    this.step = 'email';
    this.otpForm.reset();
  }

  // ============================================================
  // STEP 2 — Verify OTP
  // POST api/users/verifyForgotPasswordOtp   body: { email, otp }
  // ============================================================
  verifyOtp() {
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }

    this.isVerifyingOtp = true;

    const payload = {
      email: this.email,
      otp: this.otpForm.value.otp,
    };

    this.commonService.postData('api/users/verifyForgotPasswordOtp', payload).subscribe({
      next: () => {
        this.isVerifyingOtp = false;
        this.step = 'reset';

        this.messageService.add({
          severity: 'success',
          summary: 'OTP Verified',
          detail: 'Please set your new password',
        });
      },
      error: (err) => {
        this.isVerifyingOtp = false;
        this.showError(err, 'Invalid or expired OTP. Please try again.');
      },
    });
  }

  resendOtp() {
    if (!this.email) return;

    this.commonService
      .postData('api/users/sendForgotPasswordOtp', { email: this.email })
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'info',
            summary: 'OTP Resent',
            detail: `A new verification code has been sent to ${this.maskedEmail}`,
          });
        },
        error: (err) => {
          this.showError(err, 'Failed to resend OTP. Please try again.');
        },
      });
  }

  // ============================================================
  // STEP 3 — Reset Password
  // POST api/users/resetForgotPassword   body: { new_password, confirm_password, email }
  // ============================================================
  resetPassword() {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.isResetting = true;

    const payload = {
      new_password: this.resetForm.value.newPassword,
      confirm_password: this.resetForm.value.confirmPassword,
      email: this.email,
    };

    this.commonService.postData('api/users/resetForgotPassword', payload).subscribe({
      next: () => {
        this.isResetting = false;

        this.messageService.add({
          severity: 'success',
          summary: 'Password Reset',
          detail: 'Your password has been reset successfully. Please log in.',
        });

        setTimeout(() => this.router.navigate(['/login']), 1200);
      },
      error: (err) => {
        this.isResetting = false;
        this.showError(err, 'Failed to reset password. Please try again.');
      },
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  backToLogin() {
    this.router.navigate(['/login']);
  }
}
