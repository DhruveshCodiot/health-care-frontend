import { Form, Formik } from 'formik';
import { Link } from 'react-router-dom';
import { Building2, Mail, User, UserPlus } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert, FormCheckbox, FormInput, FormPhoneInput } from '@/components/form';
import { ROUTES } from '@/constants/routes';
import { signupInitialValues, signupSchema } from '../authValidation';
import PasswordField from './PasswordField';
import styles from './Auth.module.css';

const TermsLabel = () => (
  <>
    I agree to the{' '}
    <a href="#terms" className={styles.link}>
      Terms &amp; Conditions
    </a>{' '}
    and{' '}
    <a href="#privacy" className={styles.link}>
      Privacy Policy
    </a>
  </>
);

const SignupForm = ({ onSubmit }) => (
  <Formik initialValues={signupInitialValues} validationSchema={signupSchema} onSubmit={onSubmit}>
    {({ isSubmitting, status }) => (
      <Form className={styles.form} noValidate>
        <div className={styles.twoCol}>
          <FormInput
            name="firstName"
            label="First Name"
            placeholder="Jane"
            autoComplete="given-name"
            icon={User}
            required
          />
          <FormInput
            name="lastName"
            label="Last Name"
            placeholder="Doe"
            autoComplete="family-name"
            required
          />
        </div>
        <FormInput
          name="email"
          type="email"
          label="Email"
          placeholder="you@hospital.com"
          autoComplete="email"
          icon={Mail}
          required
        />
        <FormPhoneInput name="phone" label="Phone" required />
        <FormInput
          name="organization"
          label="Hospital/Organization"
          placeholder="MediCare General Hospital"
          autoComplete="organization"
          icon={Building2}
          required
        />
        <PasswordField
          name="password"
          label="Password"
          placeholder="Create a strong password"
          autoComplete="new-password"
          helperText="At least 8 characters with upper & lower case, a number and a symbol."
          showStrength
          required
        />
        <PasswordField
          name="confirmPassword"
          label="Confirm Password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          required
        />
        <FormCheckbox name="acceptTerms" label={<TermsLabel />} />

        <FormAlert>{status?.error}</FormAlert>

        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={UserPlus}>
          Create Account
        </Button>

        <p className={styles.switch}>
          Already have an account?{' '}
          <Link to={ROUTES.LOGIN} className={styles.link}>
            Sign In
          </Link>
        </p>
      </Form>
    )}
  </Formik>
);

export default SignupForm;
