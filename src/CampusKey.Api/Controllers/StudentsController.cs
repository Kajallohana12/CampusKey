using CampusKey.Api.Authorization;
using CampusKey.Application.Students;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/students")]
public class StudentsController : ApiControllerBase
{
    private readonly IStudentAccountService _students;

    public StudentsController(IStudentAccountService students) => _students = students;

    /// <summary>Students in the administrator's department (Super Admin sees all).</summary>
    [HttpGet]
    [Authorize(Policy = Policies.AdmissionReviewers)]
    public async Task<ActionResult<IReadOnlyList<StudentAccountDto>>> List(CancellationToken ct) =>
        Ok(await _students.ListAsync(CurrentUserId, ct));

    /// <summary>Create a student account directly with one-time temporary credentials.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.AdmissionReviewers)]
    public async Task<ActionResult<CreateStudentResult>> Create(
        CreateStudentRequest request,
        CancellationToken ct)
    {
        var result = await _students.CreateAsync(
            request, CurrentUserId, ClientIp, ClientUserAgent, ct);

        return Created($"/api/v1/students/{result.Student.Id}", result);
    }
}
