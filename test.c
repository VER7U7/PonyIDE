#include <stdio.h>
#include <math.h>

int main(void)
{
    double x, eps;

    printf("Enter x (0 < x < 2): ");
    scanf("%lf", &x);
    printf("Enter eps (> 0): ");
    scanf("%lf", &eps);

    if (x <= 0.0 || x >= 2.0 || eps <= 0.0) {
        printf("Invalid input\n");
        return 1;
    }

    double p = x - 1.0;     
    double q = 1.0 - x;    
    double sum = 0.0;
    double term;

    for (int i = 1; ; i++) {
        term = p / i;
        sum += term;
        if (fabs(term) < eps) {
            break;
        }
        p *= q;
    }

    printf("series: %.10f\n", sum);
    printf("log(x): %.10f\n", log(x));
    return 0;
}